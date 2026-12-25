// The grooves follow the transported ring frame of a trunk or branch.
// Different frequencies of the same bark photograph give the long sheets,
// the scaly breaks across them and the tiny detail on a broken edge.
export function weatheredBark(shader,map){
  shader.uniforms.furrows={value:map};
  shader.fragmentShader='uniform sampler2D furrows;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 tangentS=dFdx(vMapUv),tangentT=dFdy(vMapUv);
    vec2 ridgeScale=vec2(1.,.659);
    float range=length(vViewPosition);
    float relief=1.-smoothstep(31.,101.,range);
    vec2 q=vMapUv*ridgeScale;
    q.x+=.011*sin(11.8*q.y+sin(q.x*12.566))+.018*sin(4.81*q.y+6.283*q.x);
    vec3 sheet=textureGrad(furrows,q,.821*tangentS*ridgeScale,.821*tangentT*ridgeScale).rgb;
    vec3 knots=texture2D(furrows,vec2(3.,1.93)*vMapUv+vec2(.071,-.232)).rgb;
    vec3 peel=texture2D(map,vMapUv).rgb;
    vec3 scale=texture2D(furrows,vec2(8.,6.81)*q+.212).rgb;
    vec3 grey=vec3(.27,.55,.18);
    float r=dot(.477*sheet+.317*knots+.183*scale+.079*peel,grey);
    float crack=1.-smoothstep(.236,.405,r);
    float furrow=r-.047*crack;
    float mineral=smoothstep(.459,.642,knots.r+.603*(sheet.g-.48)+.524*(scale.g-.47));
    vec3 patina=mix(vec3(.847,.797,.708),vec3(1.108,1.113,1.131),min(1.,mineral+sheet.r));
    patina=mix(patina,vec3(.896,.996,.741),smoothstep(.005,.064,sheet.g-sheet.r+.06*knots.g-.023));
    vec3 hide=clamp(1.015+2.78*(sheet-.428)+1.68*(knots-.439)+1.443*(scale-.466),.222,1.95);
    hide=mix(hide,vec3(dot(hide,grey)),.476);
    hide*=patina*(.896+.27*mineral-.289*crack);
    vec3 textureColour=mix(.597+.543*peel,hide,.873+.088*relief);
    diffuseColor.rgb*=textureColour;
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 dx=-dFdx(vViewPosition),dy=-dFdy(vViewPosition);
    vec3 a1=cross(dy,normal),a2=cross(normal,dx);
    float det=dot(a1,dx);
    vec3 slope=(a1*dFdx(furrow)+a2*dFdy(furrow))*sign(det)/max(abs(det),1.e-9);
    normal=normalize(normal-.043*relief*slope/(1.+.012*length(slope)));
  `);
}

