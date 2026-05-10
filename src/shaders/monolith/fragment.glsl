#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
uniform vec3 uGlowColor;
uniform float uGlowIntensity;
uniform float uEdgeFresnel;
uniform float uChromaticAberration;
uniform float uScanlineStrength;
uniform float uPixelGlitch;
uniform float uScrollVelocity;
uniform float uPulse;
uniform float uDebugSolid;

varying vec3 vWorldNormal;
varying vec3 vViewDirection;

void main() {
  if (uDebugSolid > 0.5) {
    gl_FragColor = vec4(0.06, 0.78, 1.0, 1.0);
    #include <colorspace_fragment>
    #include <fog_fragment>
    return;
  }

  float vel = clamp(uScrollVelocity, 0.0, 6.0);

  float mixBlock = uPixelGlitch * min(1.0, vel * 0.55 + 0.2);
  float blocks = mix(420.0, 56.0, mixBlock);
  vec2 uvPix = floor(vUv * blocks) / blocks;
  vec2 sampleUv = mix(vUv, uvPix, mixBlock);

  float chroma = uChromaticAberration * (0.003 + vel * 0.006 + uPulse * 0.001);
  vec2 offR = vec2(chroma, -chroma * 0.35);
  vec2 offB = vec2(-chroma, chroma * 0.4);

  vec4 mapTexelR = texture2D(map, sampleUv + offR);
  vec4 mapTexelG = texture2D(map, sampleUv);
  vec4 mapTexelB = texture2D(map, sampleUv + offB);

  vec3 rgb = vec3(
    sRGBTransferEOTF(vec4(mapTexelR.rgb, 1.0)).r,
    sRGBTransferEOTF(vec4(mapTexelG.rgb, 1.0)).g,
    sRGBTransferEOTF(vec4(mapTexelB.rgb, 1.0)).b
  );
  float alpha = clamp(mapTexelG.a, 0.9, 1.0);

  rgb = pow(max(rgb, vec3(0.0)), vec3(1.18)) * 0.58;
  rgb = max(rgb - vec3(0.035), vec3(0.0));

  float scan = sin(vUv.y * 900.0) * 0.5 + 0.5;
  rgb *= mix(1.0, 0.82 + 0.18 * scan, uScanlineStrength);

  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(vViewDirection);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.2);
  vec3 rimGlow = uGlowColor * fresnel * uGlowIntensity * (0.55 + vel * 0.045);
  vec3 edgeGlow = uGlowColor * uEdgeFresnel * 0.055 * (0.8 + uPulse * 0.25);
  rgb += min(rimGlow + edgeGlow, vec3(0.32));

  vec3 outgoingLight = clamp(rgb, vec3(0.0), vec3(1.0));

  gl_FragColor = vec4(outgoingLight, alpha);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
