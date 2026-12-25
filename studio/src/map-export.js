// Include the same data in the offline edition and the hosted game.
// Keep the Copernicus grid distinct from the ODbL-derived vector data.
import {driveIn} from './forecourt.js';
import reserve from './mara-data.json' with {type:'json'};
import road from './road.json' with {type:'json'};
import settlements from './settlements.json' with {type:'json'};
import conservancies from './conservancies.json' with {type:'json'};

export function mapExtract(){
  const {path,branches,east,north}=road;
  return {
    attribution:'© OpenStreetMap contributors',
    copyright:'https://www.openstreetmap.org/copyright',
    licence:'Open Database License 1.0',
    terms:'https://opendatacommons.org/licenses/odbl/1-0/',
    sources:['https://overpass-api.de/','https://download.geofabrik.de/africa/kenya.html'],
    summary:'Selected and simplified Mara road network, rivers, reserve, destinations, conservancies and town footprints, December 2026. For an imagined visit. Do not use for navigation.',
    reference:{origin:[35.3374402,-1.5209658],datum:'WGS 84',metresPerDegree:[111280,110575],
      directions:'Map values in metres. x is east, z is south of Sekenani Gate.',
      approach:'Local route path values are distance in metres, lateral x, longitudinal z. Convert x,z to map coordinates using east and north. X = north*x - east*z. Z = east*x + north*z.'},
    ...reserve,conservancies,settlements,
    picnicSites:[{name:'Picnic Tree',osm:'node/297034399',x:-37571,z:1801}],
    designed:{sarovaDriveway:driveIn,description:'An imagined 15 m parking entrance. The original site pin is in stays.'},
    approach:{path,branches,east,north}
  };
}
export function downloadMap(){
  const link=document.createElement('a');
  const data=new Blob([JSON.stringify(mapExtract())],{type:'application/json'});
  const url=URL.createObjectURL(data);
  link.href=url;link.download='Mara-OpenStreetMap.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
