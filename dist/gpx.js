const xml={ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;' };
const escape=value=>String(value).replace(/[&<>"']/g,char=>xml[char]);

export function buildGpx(name,segments,{description,source}={}) {
  const points=segments.filter(segment=>segment.length>1).map(segment=>'<trkseg>'+
    segment.map(([lat,lng])=>'<trkpt lat="'+lat.toFixed(5)+'" lon="'+lng.toFixed(5)+'"/>').join('')+'</trkseg>').join('');
  if(!points) throw new Error('Ce trajet ne contient pas assez de points pour être exporté.');
  const metadata=description||source?'<metadata>'+
    (description?'<desc>'+escape(description)+'</desc>':'')+(source?'<link href="'+escape(source)+'"/>':'')+'</metadata>':'';
  return '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="WOOF" xmlns="http://www.topografix.com/GPX/1/1">'+
    metadata+'<trk><name>'+escape(name)+'</name>'+points+'</trk></gpx>';
}

export function downloadFile(name,blob) {
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement('a');
  anchor.href=url;
  anchor.download=name;
  anchor.hidden=true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

export function downloadGpx(name,filename,segments,metadata) {
  downloadFile(filename,new Blob([buildGpx(name,segments,metadata)],{type:'application/gpx+xml'}));
}
