const grain = `
  varying vec3 vStreetPosition;
  float streetHash(vec3 p) {
    p = fract(p * vec3(.1031,.1030,.0973));
    p += dot(p,p.yxz + 33.33);
    return fract((p.x+p.y)*p.z);
  }
  float streetNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(mix(streetHash(i),streetHash(i+vec3(1,0,0)),f.x),
                   mix(streetHash(i+vec3(0,1,0)),streetHash(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(streetHash(i+vec3(0,0,1)),streetHash(i+vec3(1,0,1)),f.x),
                   mix(streetHash(i+vec3(0,1,1)),streetHash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
`;

const vinylGrain = `
  vec3 p = vStreetPosition;
  float cloud = streetNoise(p*vec3(9.,1.6,8.))*.68 + streetNoise(p*vec3(23.,7.,18.))*.32;
  float worn = smoothstep(.41,.8,cloud);
  float dye = .68 + cloud*.43 + streetNoise(p*79.)*.12;
  diffuseColor.rgb *= dye * vec3(1., .93+worn*.12, .81+worn*.21);
`;

const buildingGrain = `
  vec3 p = vStreetPosition;
  float damp = streetNoise(p*vec3(11.,1.4,11.))*.55 + streetNoise(p*4.)*.45;
  float stipple = streetNoise(p*49.);
  float weathering = .50 + damp*.56 + stipple*.22;
  diffuseColor.rgb *= weathering * vec3(.94+damp*.08,1.,1.07-damp*.12);
`;

function textureMaterial(material, vinyl) {
  material.customProgramCacheKey = () => vinyl ? 'vinyl weathering' : 'masonry weathering';
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vStreetPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvStreetPosition = (modelMatrix * vec4(position,1.)).xyz;',
    );
    shader.fragmentShader = grain + shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n' + (vinyl ? vinylGrain : buildingGrain),
    );
    if (vinyl) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= dye;');
    }
  };
}

export function addSurfaceDetail(tent, alley) {
  tent.traverse(object => {
    if (/Persimmon vinyl|Burnt orange binding/.test(object.material?.name)) {
      textureMaterial(object.material, true);
    }
  });
  alley.traverse(object => {
    if (/plaster|brick|Curb concrete|Rain-dark steel/.test(object.material?.name)) {
      textureMaterial(object.material, false);
    }
  });
}
