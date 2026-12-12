import {CanvasTexture, SRGBColorSpace} from 'three';

// One small mipmapped screen print, shared by all copies of Nathan.
let print;
function surfClub() {
  if (print) return print;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.beginPath();
  ctx.arc(128, 109, 100, 0, 2*Math.PI);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, 10, 0, 154);
  sky.addColorStop(0, '#ff5365');
  sky.addColorStop(.65, '#ffa445');
  sky.addColorStop(1, '#ffe394');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 117);
  ctx.fillRect(0, 121, 256, 15);
  ctx.fillRect(0, 141, 256, 10);
  ctx.fillStyle = '#fff8cc';
  ctx.beginPath();
  ctx.arc(154, 109, 33, Math.PI, 2*Math.PI);
  ctx.fill();
  ctx.fillStyle = '#6ff4cf';
  ctx.fillRect(0, 157, 256, 10);
  ctx.fillRect(0, 173, 256, 7);
  ctx.fillRect(0, 188, 256, 5);

  // Windblown palm silhouette.
  ctx.fillStyle = '#071e33';
  ctx.fill(new Path2D('M36 182 Q90 137 90 75 Q100 132 58 182Z'));
  ctx.translate(90, 76);
  for (const angle of [-1.05, -.44, .08, .72, 1.68, 2.38, 3.05, 3.7]) {
    ctx.save();
    ctx.rotate(angle);
    ctx.fill(new Path2D('M-4 4 Q22 -32 60 3 Q45 -3 38 -2 L34 -9 L34 -2 Q18 -5 -4 9Z'));
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = '#fff7d6';
  ctx.font = '900 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BRICKELL', 128, 239, 228);
  print = new CanvasTexture(canvas);
  print.colorSpace = SRGBColorSpace;
  return print;
}

// Dye in linear color, keeping folds and highlights from each original scan.
// These masks use the garment colors and bind-pose coordinates in the GLBs.
const outfits = {
  mike: `
    vec3 cloth = diffuseColor.rgb;
    if (rest.y > .95 && rest.y < 1.54 && cloth.r < .13 && cloth.g < .12 && cloth.b > .45 * cloth.r) {
      float weave = .18 + 15.0 * cloth.g;
      float panel = rest.y + .03 + .38 * abs(rest.x);
      vec3 dye = panel > 1.38 ? vec3(.028, .29, .44) : vec3(.034, .073, .19);
      if (panel > 1.315 && panel < 1.365) dye = vec3(1.0, .235, .055);
      if (panel > 1.284 && panel < 1.304) dye = vec3(1.0, .86, .56);
      float mask = 1.0 - smoothstep(.065, .13, cloth.r);
      diffuseColor.rgb = mix(cloth, dye * weave, mask);
    }`,
  pink: `
    vec3 cloth = diffuseColor.rgb;
    if (cloth.r > 1.5 * cloth.g && cloth.b > 1.5 * cloth.g && rest.y > .95 && (rest.y < 1.53 || rest.z > -.105)) {
      float pigment = max(cloth.r, cloth.b);
      if (rest.y > 1.44) {
        diffuseColor.rgb = pigment * mix(vec3(.32,.025,.27), vec3(1.22,.15,.31), smoothstep(1.45,1.76,rest.y));
      } else {
        float band = rest.y + .2 * abs(rest.x);
        vec3 dye = mix(vec3(.32,.014,.28), vec3(1.1,.08,.18), smoothstep(1.0,1.32,rest.y));
        if (band > 1.125 && band < 1.15) dye = vec3(.96,.28,.17);
        if (band > 1.16 && band < 1.172) dye = vec3(1.,.83,.59);
        diffuseColor.rgb = pigment * dye;
      }
    }`,
  nathan: `
    vec3 cloth = diffuseColor.rgb;
    // Resolve print mip levels before diverging at the fabric edges.
    vec2 dx = dFdx(rest.xy), dy = dFdy(rest.xy);
    if (rest.y > .94 && rest.y < 1.59 && cloth.b > .68 * cloth.r) {
      bool back = rest.z > .0;
      vec2 size = back ? vec2(.29) : vec2(-.10,.10);
      vec2 center = back ? vec2(.0,1.33) : vec2(-.09,1.39);
      vec2 uv = (rest.xy - center) / size;
      vec4 ink = vec4(0.);
      if (max(abs(uv.x),abs(uv.y)) < .5) ink = textureGrad(clubPrint, uv + .5, dx / size, dy / size);
      vec3 dye = mix(vec3(.012,.18,.24), ink.rgb * 1.4, ink.a);
      float mask = smoothstep(.065, .19, cloth.g) * smoothstep(.68 * cloth.r, .9 * cloth.r + .001, cloth.b);
      diffuseColor.rgb = mix(cloth, cloth * dye, mask);
    }`,
};

// Capture the fabric before skinning so the print follows the animations.
// Keep the GLTF material's lighting, normal maps and alpha cutouts intact.
export function styleCharacter(material, kind) {
  if (!Object.hasOwn(outfits, kind)) return;
  const nathan = kind === 'nathan';
  material.customProgramCacheKey = () => 'outfit-' + kind;
  material.onBeforeCompile = shader => {
    if (nathan) shader.uniforms.clubPrint = {value:surfClub()};
    const varying = 'varying vec3 rest;\n';
    const position = nathan ? 'position * vec3(-.01, .01, -.01)' : 'position';
    shader.vertexShader = varying + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nrest = ' + position + ';');
    // A faint sky reflection keeps dark fabric legible against asphalt at night.
    shader.fragmentShader = varying + (nathan ? 'uniform sampler2D clubPrint;\n' : '') +
      shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + outfits[kind])
        .replace('#include <opaque_fragment>', `
          float edge = 1. - saturate(dot(geometryNormal, geometryViewDir));
          outgoingLight += vec3(.016,.028,.044) * edge * edge * edge;
          #include <opaque_fragment>`);
  };
}
