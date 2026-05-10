#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>

uniform float uTime;
uniform float uBendAmount;
uniform float uTwistAmount;
uniform float uWaveAmplitude;
uniform float uScrollVelocity;

varying vec3 vWorldNormal;
varying vec3 vViewDirection;

void main() {
  #include <uv_vertex>

  vec3 transformed = position;
  vec3 objectNormal = normal;

  float h = uv.y;
  float arch = sin((h - 0.5) * 3.14159265);

  float velBoost = 1.0 + clamp(uScrollVelocity, 0.0, 4.0) * 0.35;
  transformed.z += arch * uBendAmount * velBoost * 0.45;

  float twist = transformed.y * uTwistAmount + uTime * 0.22;
  float c = cos(twist);
  float s = sin(twist);
  float tx = transformed.x * c - transformed.z * s;
  float tz = transformed.x * s + transformed.z * c;
  transformed.x = tx;
  transformed.z = tz;

  float wave = sin(uv.x * 6.2831853 * 2.0 - uTime * 2.2);
  transformed += objectNormal * wave * uWaveAmplitude * (0.7 + uScrollVelocity * 0.55);

  vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
  vViewDirection = cameraPosition - worldPosition.xyz;

  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  #include <fog_vertex>

  gl_Position = projectionMatrix * mvPosition;
}
