import * as THREE from 'three';

/**
 * Light from the street lamps, worked out in the shaders instead of by ten
 * THREE.PointLights.
 *
 * Pools: every lit material gets one loop over the lamps. A lamp that is off
 * or out of reach costs a comparison; one in reach is lit exactly as three.js
 * lights a point light (same falloff, same BRDF). The number of lights never
 * changes, so lighting a lamp never rebuilds a shader.
 *
 * Streaks: the road also shows each lamp in the wet, after xhonibora.com's
 * hearth shader ("the flames, seen in the wet"). The reflected eye ray is
 * followed to the plane the lamps stand in; near a lamp it lights up,
 * stretched tall the way wet asphalt stretches a light into a streak.
 */
export const MAX_LAMPS = 12;

/** Stands where a PointLight stood, with the same fields, but adds no light to the scene's count. */
export function createLampSource(color, distance, decay = 2) {
  const src = new THREE.Object3D();
  src.isLampSource = true;
  src.color = new THREE.Color(color);
  src.intensity = 0;
  src.distance = distance;
  src.decay = decay;
  return src;
}

const isLit = (m) =>
  m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial);

export function createLampLight() {
  const pools = {
    uLampPos: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector4()) }, // view space xyz, reach
    uLampColor: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Color(0, 0, 0)) }, // colour × intensity
  };
  const streaks = {
    uStreakAt: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector4()) }, // world xyz, strength
    uStreakColor: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Color()) },
    uStreakPlaneZ: { value: 0 },
    uWet: { value: 0.8 },
  };
  let getSources = () => [];
  const at = new THREE.Vector3();
  const patched = new WeakSet();

  const POOL_DECL = `
    uniform vec4 uLampPos[${MAX_LAMPS}];
    uniform vec3 uLampColor[${MAX_LAMPS}];`;
  const POOL_LOOP = `
    #if defined( RE_Direct )
    for ( int i = 0; i < ${MAX_LAMPS}; i ++ ) {
      vec3 lampColor = uLampColor[ i ];
      if ( lampColor.r + lampColor.g + lampColor.b <= 0.0 ) continue;
      vec3 toLamp = uLampPos[ i ].xyz - geometryPosition;
      float lampDist = length( toLamp );
      float lampReach = uLampPos[ i ].w;
      if ( lampDist >= lampReach ) continue;
      IncidentLight lampLight;
      lampLight.direction = toLamp / lampDist;
      lampLight.color = lampColor * getDistanceAttenuation( lampDist, lampReach, 2.0 );
      lampLight.visible = true;
      RE_Direct( lampLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    }
    #endif`;

  /** Adds the lamp pools to one lit material. Safe to call twice. */
  function patch(material) {
    if (!isLit(material) || patched.has(material)) return;
    patched.add(material);
    const before = material.onBeforeCompile;
    const ownKey =
      material.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey
        ? material.customProgramCacheKey.bind(material)
        : () => before.toString();
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      shader.uniforms.uLampPos = pools.uLampPos;
      shader.uniforms.uLampColor = pools.uLampColor;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <lights_pars_begin>', `#include <lights_pars_begin>\n${POOL_DECL}`)
        .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n${POOL_LOOP}`);
    };
    material.customProgramCacheKey = () => `${ownKey()}|lamp-pools`;
    material.needsUpdate = true;
  }

  /** Every lit material under root. */
  function patchAll(root) {
    root.traverse((o) => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) patch(m);
    });
  }

  /** The road: lamps seen in the wet. Call before patch(). */
  function addWetStreaks(material) {
    const before = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      Object.assign(shader.uniforms, streaks);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vStreakWorld;')
        .replace(
          '#include <worldpos_vertex>',
          '#include <worldpos_vertex>\nvStreakWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;'
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vStreakWorld;
          uniform vec4 uStreakAt[${MAX_LAMPS}];
          uniform vec3 uStreakColor[${MAX_LAMPS}];
          uniform float uStreakPlaneZ;
          uniform float uWet;`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          {
            vec3 see = normalize( vStreakWorld - cameraPosition );
            vec3 back = reflect( see, vec3( 0.0, 1.0, 0.0 ) );
            float fres = 0.04 + 0.96 * pow( 1.0 - max( - see.y, 0.0 ), 5.0 );
            float t = ( uStreakPlaneZ - vStreakWorld.z ) / min( back.z, -1e-3 );
            vec3 hit = vStreakWorld + back * max( t, 0.0 );
            float spread = 1.0 + 0.08 * abs( t );
            vec3 wet = vec3( 0.0 );
            for ( int i = 0; i < ${MAX_LAMPS}; i ++ ) {
              vec4 s = uStreakAt[ i ];
              if ( s.w <= 0.0 ) continue;
              vec2 d = hit.xy - s.xy;
              // Narrow across, long down the road; softer the farther the light.
              wet += uStreakColor[ i ] * s.w * exp( - ( d.x * d.x * 9.0 + d.y * d.y * 0.35 ) / spread );
            }
            totalEmissiveRadiance += wet * uWet * fres * step( 0.0, t );
          }`
        );
    };
    const ownKey = material.customProgramCacheKey.bind(material);
    material.customProgramCacheKey = () => `${ownKey()}|wet-streaks`;
    material.needsUpdate = true;
  }

  /** A function giving the lamps lit right now (createLampSource objects). */
  function setSources(fn) {
    getSources = fn;
  }

  /** Each frame, after the camera has moved. */
  function update(camera) {
    camera.updateMatrixWorld();
    const sources = getSources() || [];
    let planeZ = 0;
    for (let i = 0; i < MAX_LAMPS; i++) {
      const src = sources[i];
      const strength = src && src.visible ? Math.max(0, src.intensity) : 0;
      if (src) {
        src.getWorldPosition(at);
        planeZ = at.z;
        streaks.uStreakAt.value[i].set(at.x, at.y, at.z, strength * 0.16);
        streaks.uStreakColor.value[i].copy(src.color);
        at.applyMatrix4(camera.matrixWorldInverse);
        pools.uLampPos.value[i].set(at.x, at.y, at.z, src.distance || 8);
        pools.uLampColor.value[i].copy(src.color).multiplyScalar(strength);
      } else {
        streaks.uStreakAt.value[i].w = 0;
        pools.uLampColor.value[i].setRGB(0, 0, 0);
      }
    }
    streaks.uStreakPlaneZ.value = planeZ;
  }

  return { patch, patchAll, addWetStreaks, setSources, update, setWet: (w) => (streaks.uWet.value = w) };
}
