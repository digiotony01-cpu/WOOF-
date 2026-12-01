"""Build WOOF's offline directory from documented ODbL snapshots."""

from argparse import ArgumentParser
from collections import Counter
from datetime import date
import json
import math
from pathlib import Path
import re
from urllib.parse import urlsplit


ANIMAL_HELP = {"refuge": "shelter", "fourriere": "pound", "veterinaire": "vet"}
ANIMAL_SHOPS = {"pet": "shop", "pet_grooming": "grooming"}
LABELS = {"shelter": "Refuge animalier", "pound": "Fourrière animale", "vet": "Cabinet vétérinaire"}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def clean(value):
    return " ".join(value.split())[:180] if isinstance(value, str) else ""


def site(value):
    try:
        candidate = clean(value)
        uri = urlsplit(candidate)
        if (
            uri.scheme in {"http", "https"}
            and uri.hostname and "." in uri.hostname
            and not uri.username and not uri.password
            and not any(char.isspace() for char in candidate)
        ):
            return candidate
    except ValueError:
        pass
    return ""


def phone(value):
    result = re.sub(r"[(). -]", "", clean(value))
    return result if re.fullmatch(r"\+?\d{6,15}", result, flags=re.ASCII) else ""


def record(key, kind, name, lat, lng, *, town="", address="", website="", telephone="", osm="", approximate=False):
    if not (math.isfinite(lat) and math.isfinite(lng) and abs(lat) <= 90 and abs(lng) <= 180):
        raise ValueError(f"Coordonnées invalides pour {key}")
    entry = {"id": key, "kind": kind, "name": name, "lat": round(lat, 5), "lng": round(lng, 5)}
    for field, value in (("town", town), ("address", address), ("site", site(website)), ("phone", phone(telephone)), ("osm", osm)):
        if value:
            entry[field] = value
    if approximate:
        entry["approximate"] = True
    return entry


def help_records(source, manifest):
    for dept in manifest["departements"]:
        file = read(source / dept["fichier"])
        if file["type"] != "FeatureCollection" or file["genere_le"] != manifest["genere_le"]:
            raise ValueError("Les départements doivent venir de la même extraction")
        for feature in file["features"]:
            point = feature["geometry"]
            properties = feature["properties"]
            kind = ANIMAL_HELP.get(properties["type"])
            if not kind or point["type"] != "Point":
                continue
            name = clean(properties.get("nom"))
            lng, lat = point["coordinates"]
            osm = clean(properties.get("osm"))
            yield record(
                feature["id"], kind, name or LABELS[kind], lat, lng,
                town=clean(properties.get("commune")),
                website=properties.get("site"),
                telephone=properties.get("telephone"),
                osm=osm,
                approximate=not osm or not name,
            )


def shop_records(snapshot):
    features = snapshot.get("features", [])
    if not features or len(features) != snapshot["numberMatched"]:
        raise ValueError("L’extraction des commerces est vide ou incomplète")
    for feature in features:
        tags = feature["properties"]
        kind = ANIMAL_SHOPS.get(tags.get("shop"))
        name = clean(tags.get("name") or tags.get("brand"))
        if not kind or not name:
            continue
        lng, lat = feature["geometry"]["coordinates"]
        osm = f'{tags["osm_type"]}/{tags["osm_id"]}'
        address = " ".join(filter(None, (clean(tags.get("addr-housenumber")), clean(tags.get("addr-street")))))
        postcode = clean(tags.get("addr-postcode"))
        town = clean(tags.get("addr-city"))
        locality = " ".join(filter(None, (postcode if re.fullmatch(r"\d{5}", postcode) else "", town)))
        yield record(
            "osm:" + osm, kind, name, lat, lng,
            town=locality,
            address=address,
            website=tags.get("contact-website") or tags.get("website") or tags.get("url"),
            telephone=tags.get("contact-phone") or tags.get("phone"),
            osm=osm,
        )


def store_websites(places, audited):
    counts = Counter()
    for place in places.values():
        if place['kind'] != 'shop':
            continue
        store = audited['stores'].get(place['id'])
        brand = re.sub(r'[^\w]+', ' ', place['name'].lower()).strip()
        candidate = site(store['url']) if store else ''
        if candidate:
            place.update(site=candidate, siteKind='store')
            counts['store'] += 1
        elif not place.get('site') and (candidate := site(audited['brands'].get(brand))):
            place.update(site=candidate, siteKind='brand')
            counts['brand'] += 1
    return counts


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Dossier du manifeste et des fichiers GeoJSON Mission Museaux")
    parser.add_argument("destination", type=Path)
    parser.add_argument("--shops", type=Path, required=True, help="Extraction magOSM des animaleries et toiletteurs")
    parser.add_argument("--store-websites", type=Path, default=Path(__file__).with_name('store-websites.json'))
    args = parser.parse_args()
    manifest = read(args.source / "index.json")
    places = {place["id"]: place for place in help_records(args.source, manifest)}
    shops = read(args.shops)
    for place in shop_records(shops):
        places.setdefault(place["id"], place)
    audited = read(args.store_websites)
    link_counts = store_websites(places, audited)
    help_date = date.fromisoformat(manifest["genere_le"][:10])
    shop_date = date.fromisoformat(shops["timeStamp"][:10])

    counts = Counter(place["kind"] for place in places.values())
    if counts["vet"] < 1000 or counts["shelter"] < 100:
        raise ValueError(f"Couverture nationale insuffisante : {counts}")
    sources = [
        {"name": "Mission Museaux", "url": manifest["methode"], "date": help_date.isoformat()},
        {"name": "magOSM", "url": "https://www.data.gouv.fr/datasets/localisations-des-magasins-dans-openstreetmap", "date": shop_date.isoformat()},
        {"name": "OpenStreetMap et ses contributeurs", "url": "https://www.openstreetmap.org/copyright"},
        {"name": "Insee Sirene", "date": manifest["sources"]["sirene"]["date"]},
        {"name": "Service-Public.fr (DILA)"},
        {"name": "Répertoire officiel Maxi Zoo", "url": audited['sources'][0], "date": audited['checkedOn']},
    ]
    result = {
        "licence": "ODbL 1.0",
        "licenceUrl": "https://opendatacommons.org/licenses/odbl/1-0/",
        "sources": sources,
        "dateLabel": f"Refuges et soins au {help_date:%d/%m/%Y} · Commerces au {shop_date:%d/%m/%Y}",
    }
    rows = sorted(places.values(), key=lambda place: (place["kind"], place["id"]))
    header = json.dumps(result, ensure_ascii=False, indent=2)
    payload = ",\n".join("    " + json.dumps(place, ensure_ascii=False, separators=(",", ":")) for place in rows)
    args.destination.write_text(header.rstrip("\n}") + ',\n  "places": [\n' + payload + "\n  ]\n}\n", encoding="utf-8")
    print(dict(sorted(counts.items())), dict(link_counts))


if __name__ == "__main__":
    main()
