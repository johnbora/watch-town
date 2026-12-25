import * as THREE from 'three';

/**
 * Haze that takes the sky's colour in the direction you look, after the
 * veil() in xhonibora.com's ground shaders: a far wall fades into the
 * horizon behind it, a roofline into the sky above, and the air toward the
 * moon picks up a little of its light. three.js fog would fade everything
 * to one flat colour instead.
 *
 * Installed once, before any material compiles: it swaps three's fog chunks,
 * so every fogged material gets it (lit, unlit, points, sprites). The fog's
 * density still comes from scene.fog, so the Fog slider works as before.
 *
 * The sky colours live in one Float32Array that every material's uniforms
 * share by reference (three clones Color and Vector uniforms per material,
 * but passes typed arrays through), so a sky change costs no per-material
 * work.
 */

// horizon, mid sky, top sky, moon colour, moon direction (world)
const HAZE = new Float32Array(15);
let installed = false;

export function installHaze() {
  if (installed) return;
  installed = true;
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = C.fog_pars_vertex.replace(
    'varying float vFogDepth;',
    'varying float vFogDepth;\n\tvarying vec3 vFogDir;'
  );
  C.fog_vertex = C.fog_vertex.replace(
    'vFogDepth = - mvPosition.z;',
    // View space back to world, rotation only (mvPosition * viewMatrix = transpose(view) * mvPosition).
    'vFogDepth = - mvPosition.z;\n\tvFogDir = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;'
  );
  C.fog_pars_fragment = C.fog_pars_fragment.replace(
    'varying float vFogDepth;',
    `varying float vFogDepth;
	varying vec3 vFogDir;
	uniform vec3 uHazeSky[ 5 ];
	vec3 hazeColor( vec3 fallback ) {
		vec3 hor = uHazeSky[ 0 ];
		// A material that missed the shared uniform (a custom ShaderMaterial) keeps plain fog.
		if ( hor.r + hor.g + hor.b <= 0.0 ) return fallback;
		vec3 d = normalize( vFogDir );
		// The sky dome's colours (weather.js), by direction. Level and looking
		// down it is the blend plain fog used, so the street and Stormwind's
		// canal keep the brightness they were tuned to; looking up it deepens
		// into the sky above, and overhead into the top of the sky.
		vec3 c = mix( hor, uHazeSky[ 1 ], mix( 0.55, 1.0, smoothstep( 0.0, 0.35, d.y ) ) );
		c = mix( c, uHazeSky[ 2 ], smoothstep( 0.3, 0.85, d.y ) );
		// Forward scatter: the air between you and the moon catches its light.
		float m = max( dot( d, uHazeSky[ 4 ] ), 0.0 );
		return c + uHazeSky[ 3 ] * ( 0.02 * pow( m, 24.0 ) + 0.006 * pow( m, 4.0 ) );
	}`
  );
  C.fog_fragment = C.fog_fragment.replace(
    'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
    'gl_FragColor.rgb = mix( gl_FragColor.rgb, hazeColor( fogColor ), fogFactor );'
  );
  // Every built-in shader with fog gets the shared colours.
  for (const lib of Object.values(THREE.ShaderLib)) {
    if (lib.uniforms && 'fogColor' in lib.uniforms) lib.uniforms.uHazeSky = { value: HAZE };
  }
}

/** Colours are linear THREE.Colors; moonDir a world direction. */
export function setHaze({ horizon, mid, top, moon, moonDir }) {
  horizon.toArray(HAZE, 0);
  mid.toArray(HAZE, 3);
  top.toArray(HAZE, 6);
  moon.toArray(HAZE, 9);
  moonDir.toArray(HAZE, 12);
}
