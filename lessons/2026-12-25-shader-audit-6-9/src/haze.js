import * as THREE from 'three';

/**
 * Haze that takes the sky's colour in the direction you look. three.js fog
 * fades everything to one flat colour; this keeps fog's density (scene.fog)
 * and swaps the colour it fades to.
 *
 * It works by editing three's shader chunks, the GLSL snippets every
 * built-in material is stitched from, so it must run before the first
 * material compiles.
 */

// horizon, mid sky, top sky, moon colour, moon direction: 5 vec3s.
const HAZE = new Float32Array(15);
let installed = false;

export function installHaze() {
  if (installed) return;
  installed = true;
  const C = THREE.ShaderChunk;

  // 1. A new varying: the direction from the camera to this point, in world space.
  C.fog_pars_vertex = C.fog_pars_vertex.replace(
    'varying float vFogDepth;',
    'varying float vFogDepth;\n\tvarying vec3 vFogDir;'
  );
  C.fog_vertex = C.fog_vertex.replace(
    'vFogDepth = - mvPosition.z;',
    // mvPosition is in view space. v * M multiplies by M's transpose, and the
    // transpose of a rotation is its inverse: view space back to world.
    'vFogDepth = - mvPosition.z;\n\tvFogDir = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;'
  );

  // 2. The colour to fade to, looked up by that direction.
  C.fog_pars_fragment = C.fog_pars_fragment.replace(
    'varying float vFogDepth;',
    `varying float vFogDepth;
	varying vec3 vFogDir;
	uniform vec3 uHazeSky[ 5 ];
	vec3 hazeColor( vec3 fallback ) {
		vec3 hor = uHazeSky[ 0 ];
		// Nothing set (or a material that missed the uniform): plain fog.
		if ( hor.r + hor.g + hor.b <= 0.0 ) return fallback;
		vec3 d = normalize( vFogDir );
		// Level and looking down: the same horizon/mid blend plain fog used,
		// so the street keeps its brightness. Looking up it deepens into the
		// sky above, and overhead into the top of the sky.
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

  // 3. Every built-in shader that has fog gets the uniform. three copies
  //    Color and Vector uniforms per material, but hands typed arrays on as
  //    they are: every material shares this one array.
  for (const lib of Object.values(THREE.ShaderLib)) {
    if (lib.uniforms && 'fogColor' in lib.uniforms) lib.uniforms.uHazeSky = { value: HAZE };
  }
}

/** Colours are linear THREE.Colors; moonDir is a world direction. */
export function setHaze({ horizon, mid, top, moon, moonDir }) {
  horizon.toArray(HAZE, 0);
  mid.toArray(HAZE, 3);
  top.toArray(HAZE, 6);
  moon.toArray(HAZE, 9);
  moonDir.toArray(HAZE, 12);
}
