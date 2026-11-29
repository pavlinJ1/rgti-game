struct VertexInput {
    @location(0) position: vec3f,
    @location(1) normal: vec3f,
    @location(2) uv: vec2f,
    @location(3) tangent: vec3f,
}

struct SkinnedVertexInput {
    @location(0) position: vec3f,
    @location(1) normal: vec3f,
    @location(2) uv: vec2f,
    @location(3) tangent: vec3f,
    @location(4) joints: vec4u,
    @location(5) weights: vec4f
}

struct VertexOutput {
   @builtin(position) position: vec4f, 
   @location(0) uv: vec2f,
   @location(1) viewNormal: vec3f,
   @location(2) viewPosition: vec3f,
}

struct Camera {
    view: mat4x4f,
    projection: mat4x4f
}

struct Model {
    matrix: mat4x4f,
    normalMatrix: mat4x4f,  //matrika normal - za shaderje
}
struct LightData {
    positionType: vec4f,
    colorIntensity: vec4f,
    parameters: vec4f,
}

struct SceneLighting {
    header: vec4u,    //spravi vse luci v sceni
    lights: array<LightData>,
}


@group(0) @binding(1) var<storage, read> lighting: SceneLighting;

@group(0) @binding(0) var<uniform> camera: Camera;
@group(1) @binding(0) var<uniform> model: Model;
@group(2) @binding(0) var<uniform> color: vec4f;
@group(2) @binding(1) var baseTexture: texture_2d<f32>;
@group(2) @binding(2) var textureSampler: sampler;
@group(3) @binding(0) var<storage, read> jointMatrices: array<mat4x4f>;

@vertex
fn vertex(input:VertexInput) -> VertexOutput {
    let worldPosition = model.matrix * vec4f(input.position, 1.0);
    let viewPosition = camera.view * worldPosition;

    var output: VertexOutput;
    output.position = camera.projection * viewPosition;  //rabimo camera position za specular light
    output.uv = input.uv;
    output.viewNormal = normalize(
        (camera.view * model.normalMatrix * vec4f(input.normal, 0.0)).xyz   //kamera + normale + transformacija normal 
    );
    output.viewPosition = viewPosition.xyz;
    return output;
}
@vertex
fn vertexSkinned(input: SkinnedVertexInput) -> VertexOutput {
    let skin =
        input.weights.x * jointMatrices[input.joints.x] +
        input.weights.y * jointMatrices[input.joints.y] +
        input.weights.z * jointMatrices[input.joints.z] +
        input.weights.w * jointMatrices[input.joints.w];

    let worldPosition = model.matrix * skin * vec4f(input.position, 1.0);
    let viewPosition = camera.view * worldPosition;

    var output: VertexOutput;
    output.position = camera.projection * viewPosition;
    output.uv = input.uv;
    output.viewNormal = normalize(
        (camera.view * model.normalMatrix * skin * vec4f(input.normal, 0.0)).xyz
    );
    output.viewPosition = viewPosition.xyz;
    return output;
}

//PHONGOV MODEL
@fragment
fn fragment(input: VertexOutput) -> @location(0) vec4f {
    //lightting.directionIntesity: .xyz: smer, .w: intenziteta
    //albedo: .rgb: barve materiala, .a:opacity

    let albedo = textureSample(baseTexture, textureSampler, input.uv) * color;
    let N = normalize(input.viewNormal);   //normale
    let V = normalize(-input.viewPosition);

    var diffuseFactor = vec3f(0.0);
    var specularFactor = vec3f(0.0);
    let shininess = 32.0;
    let specularStrength = 0.35;

    //za vse luci v sceni, lighting.header.x spravlja count luci
    for (var i = 0u; i < lighting.header.x; i += 1u) {
        let light = lighting.lights[i];
        var L = vec3f(0.0);
        var attenuation = 1.0;

        // POMEMBNO: A type value below 0.5 marks a point light.
        if (light.positionType.w < 0.5) {
            // Transform its world-space position into view space, then point from the surface to it.
            let lightPositionView =
                (camera.view * vec4f(light.positionType.xyz, 1.0)).xyz;
            let toLight = lightPositionView - input.viewPosition;
            let distanceToLight = length(toLight);

            //skip point lights outside their configured range
            if (light.parameters.x > 0.0 && distanceToLight > light.parameters.x) {
                continue;
            }

            //normalize the direction and reduce contribution with distance
            L = toLight / max(distanceToLight, 0.0001);
            attenuation = 1.0 / (1.0 + distanceToLight * distanceToLight);
        } else {
            //OSTALE SO DIRECTIONAL
            // Directional lights store the direction their rays travel; negate it to get surface-to-light.
            L = normalize(
                (camera.view * vec4f(-light.positionType.xyz, 0.0)).xyz
            );
        }

        //Lambert diffuse: surfaces facing the light receive more illumination.
        let normalLight = max(dot(N, L), 0.0);
        diffuseFactor +=
            light.colorIntensity.rgb * normalLight *
            light.colorIntensity.w * attenuation;

        //Phong specular: brighten the surface when reflected light points toward the viewer.
        let reflectedLight = reflect(-L, N);
        let specularAmount = select(
            0.0,
            pow(max(dot(reflectedLight, V), 0.0), shininess),
            normalLight > 0.0
        );
        specularFactor +=
            light.colorIntensity.rgb * specularAmount * specularStrength *
            light.colorIntensity.w * attenuation;
    }

    //ambientna luc
    let ambient = 0.1;
    let ambientColor = vec3f(0.5, 0.8, 1.0);
    let ambientFactor = ambient * ambientColor;

    return vec4f(
        albedo.rgb * (diffuseFactor + ambientFactor) + specularFactor,
        albedo.a
    );
}