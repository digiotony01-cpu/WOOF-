import {motionAllowed} from './feedback.js?v=11.1';

export function createReplayTrack(groups, distance) {
  const points = [];
  for (const group of groups) {
    group.forEach((position, index) => {
      const previous = points.at(-1);
      if (!previous) {
        points.push({position, offset:0, gap:false});
        return;
      }
      const length = distance(previous.position, position);
      if (!length) return;
      const gap = index === 0;
      // Give a discontinuity a brief beat, without inventing a route through it.
      points.push({position, gap, offset:previous.offset + (gap ? Math.min(length, 20) : length)});
    });
  }
  if (points.length < 2) return null;
  const length = points.at(-1).offset;

  function pointAt(progress) {
    if (progress <= 0) return points[0].position;
    if (progress >= 1) return points.at(-1).position;
    const offset = progress * length;
    let low = 1, high = points.length - 1;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (points[middle].offset < offset) low = middle + 1;
      else high = middle;
    }
    const {position, offset:end, gap} = points[low];
    const previous = points[low - 1];
    if (offset === end) return position;
    if (gap) return previous.position;
    const ratio = (offset - previous.offset) / (end - previous.offset);
    return previous.position.map((coordinate, index) => coordinate + (position[index] - coordinate) * ratio);
  }

  return {pointAt, duration:Math.min(16_000, 6_000 + length * 5)};
}

export function mountWalkReplay(root, map, groups, leaflet) {
  const track = createReplayTrack(groups, (start, end) => map.distance(start, end));
  if (!track) return;
  root.hidden = false;

  const play = root.querySelector('.replay-play');
  const slider = root.querySelector('input');
  const value = root.querySelector('.replay-position');
  const marker = leaflet.circleMarker(track.pointAt(0), {
    radius:8, fillColor:'#f9c180', fillOpacity:1, color:'#332141', weight:2,
    className:'walk-replay-marker', interactive:false,
  }).addTo(map);
  let progress = 0, frame, started, displayed;

  function show(next) {
    progress = next;
    marker.setLatLng(track.pointAt(next));
    const percent = next >= 1 ? 100 : Math.floor(next * 100);
    if (percent === displayed) return;
    displayed = percent;
    slider.value = String(percent);
    const label = percent === 0 ? 'Départ' : percent === 100 ? 'Arrivée' : percent + ' %';
    slider.setAttribute('aria-valuetext', label);
    value.textContent = label;
  }

  function pause() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = started = undefined;
    play.textContent = progress >= 1 ? 'Rejouer' : progress > 0 ? 'Reprendre' : 'Revoir le trajet';
  }

  function step(timestamp) {
    if (document.hidden || !motionAllowed()) {
      pause();
      return;
    }
    started ??= timestamp - progress * track.duration;
    show(Math.min(1, (timestamp - started) / track.duration));
    if (progress === 1) pause();
    else frame = requestAnimationFrame(step);
  }

  play.addEventListener('click', () => {
    if (frame !== undefined) {
      pause();
      return;
    }
    if (!motionAllowed()) return;
    if (progress >= 1) show(0);
    play.textContent = 'Mettre en pause';
    frame = requestAnimationFrame(step);
  });
  slider.addEventListener('input', () => {
    show(Number(slider.value) / 100);
    pause();
  });
  function suspendWhenHidden() {
    if (document.hidden) pause();
  }
  show(0);
  document.addEventListener('visibilitychange', suspendWhenHidden);
  return () => {
    pause();
    document.removeEventListener('visibilitychange', suspendWhenHidden);
  };
}
