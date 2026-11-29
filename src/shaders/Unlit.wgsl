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
struct Lighting {
    directionIntensity: vec4f,
    color: vec4f,
}


@group(0) @binding(1) var<uniform> lighting: Lighting;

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
    let L = normalize(     
        (camera.view * vec4f(-lighting.directionIntensity.xyz, 0.0)).xyz   
    );
    let V = normalize(-input.viewPosition);
    let normalLight = max(dot(N, L), 0.0);
    //dot(N, L) - kako je povrsina obrnjena glede na vir svetlobe

    //DIFUZNA SVETLOBA - kot prej
    //upostevamo kot med normalo in lucjo, ne glede na smer pogleda
    let diffuseFactor =
        lighting.color.rgb * normalLight * lighting.directionIntensity.w; 


    //odbita svetloba: upostevamo tudi smer pogleda      
    let reflectedLight = reflect(-L, N);  //wgsl funkcija za odboj; 
    //L kaze iz povrsine proti luci, N je normala od povrsine

    let shininess = 32.0;   //shininess in specular strength trenutno za vse materiale
    let specularStrength = 0.35;
    let specularAmount = select(
        0.0,
        pow(max(dot(reflectedLight, V), 0.0), shininess),
        normalLight > 0.0
    );

    //PHONG
    let specularFactor =
        lighting.color.rgb * specularAmount * specularStrength * lighting.directionIntensity.w; 
        //.w: zadnja komponenta (light intensity)


    //ambient - konst. svetloba okolice, jo pristejemo k specular in diffuse
    let ambient = 0.1;
    let ambientColor = vec3f(0.5, 0.8, 1.0);
    let ambientFactor = ambient * ambientColor;

    //koncna slika: spremembe barv * (difuzna + ambienta svetloba ) + specular
    return vec4f(
        albedo.rgb * (diffuseFactor + ambientFactor) + specularFactor,
        albedo.a  //zadnja komponenta (opacity) se ne spremeni
    );
}