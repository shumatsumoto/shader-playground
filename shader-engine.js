class ShaderEngine {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.gl = null;
        this.program = null;
        this.vertexBuffer = null;
        this.uniformLocations = {};
        this.customUniforms = {};
        this.uniformValues = {};
        this.startTime = Date.now();
        this.mouseX = 0;
        this.mouseY = 0;
        this.isMousePressed = false;
        
        this.init();
        this.setupEventListeners();
        this.loadDefaultShader();
        this.animate();
    }
    
    init() {
        this.gl = this.canvas.getContext('webgl') || this.canvas.getContext('experimental-webgl');
        
        if (!this.gl) {
            this.showError('WebGLがサポートされていません。');
            return;
        }
        
        this.createVertexBuffer();
    }
    
    createVertexBuffer() {
        const vertices = new Float32Array([
            -1.0, -1.0,
             1.0, -1.0,
            -1.0,  1.0,
             1.0,  1.0
        ]);
        
        this.vertexBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.vertexBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, vertices, this.gl.STATIC_DRAW);
    }
    
    createShader(type, source) {
        const shader = this.gl.createShader(type);
        this.gl.shaderSource(shader, source);
        this.gl.compileShader(shader);
        
        if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
            const error = this.gl.getShaderInfoLog(shader);
            this.gl.deleteShader(shader);
            throw new Error(error);
        }
        
        return shader;
    }
    
    createProgram(vertexSource, fragmentSource) {
        try {
            const vertexShader = this.createShader(this.gl.VERTEX_SHADER, vertexSource);
            const fragmentShader = this.createShader(this.gl.FRAGMENT_SHADER, fragmentSource);
            
            const program = this.gl.createProgram();
            this.gl.attachShader(program, vertexShader);
            this.gl.attachShader(program, fragmentShader);
            this.gl.linkProgram(program);
            
            if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
                const error = this.gl.getProgramInfoLog(program);
                this.gl.deleteProgram(program);
                throw new Error('プログラムのリンクに失敗: ' + error);
            }
            
            this.gl.deleteShader(vertexShader);
            this.gl.deleteShader(fragmentShader);
            
            return program;
        } catch (error) {
            throw error;
        }
    }
    
    getUniformLocations(program) {
        const locations = {};
        locations.iTime = this.gl.getUniformLocation(program, 'iTime');
        locations.iResolution = this.gl.getUniformLocation(program, 'iResolution');
        locations.iMouse = this.gl.getUniformLocation(program, 'iMouse');
        locations.position = this.gl.getAttribLocation(program, 'position');
        
        for (const [name, uniform] of Object.entries(this.customUniforms)) {
            locations[name] = this.gl.getUniformLocation(program, name);
        }
        
        return locations;
    }
    
    parseCustomUniforms(fragmentSource) {
        const uniformRegex = /uniform\s+(float|int|vec2|vec3|vec4|bool)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*;/g;
        const customUniforms = {};
        let match;
        
        while ((match = uniformRegex.exec(fragmentSource)) !== null) {
            const type = match[1];
            const name = match[2];
            
            if (!['iTime', 'iResolution', 'iMouse'].includes(name)) {
                customUniforms[name] = {
                    type: type,
                    name: name
                };
                
                if (!this.uniformValues[name]) {
                    switch (type) {
                        case 'float':
                            this.uniformValues[name] = 1.0;
                            break;
                        case 'int':
                            this.uniformValues[name] = 1;
                            break;
                        case 'vec2':
                            this.uniformValues[name] = [0.0, 0.0];
                            break;
                        case 'vec3':
                            this.uniformValues[name] = [1.0, 0.0, 0.0];
                            break;
                        case 'vec4':
                            this.uniformValues[name] = [1.0, 0.0, 0.0, 1.0];
                            break;
                        case 'bool':
                            this.uniformValues[name] = false;
                            break;
                    }
                }
            }
        }
        
        return customUniforms;
    }
    
    generateCustomUniformDeclarations(customUniforms) {
        let declarations = '';
        for (const [name, uniform] of Object.entries(customUniforms)) {
            declarations += `uniform ${uniform.type} ${name};\n`;
        }
        return declarations;
    }
    
    compileShader(fragmentSource) {
        this.customUniforms = this.parseCustomUniforms(fragmentSource);
        
        const vertexSource = `
            attribute vec2 position;
            void main() {
                gl_Position = vec4(position, 0.0, 1.0);
            }
        `;
        
        const fullFragmentSource = `
            precision mediump float;
            uniform float iTime;
            uniform vec3 iResolution;
            uniform vec4 iMouse;
            
            ${fragmentSource}
            
            void main() {
                vec2 fragCoord = gl_FragCoord.xy;
                vec4 color = vec4(0.0);
                mainImage(color, fragCoord);
                gl_FragColor = color;
            }
        `;
        
        try {
            if (this.program) {
                this.gl.deleteProgram(this.program);
            }
            
            this.program = this.createProgram(vertexSource, fullFragmentSource);
            this.uniformLocations = this.getUniformLocations(this.program);
            
            this.updateInputsUI();
            this.hideError();
            return true;
        } catch (error) {
            this.showError(error.message);
            return false;
        }
    }
    
    setUniformValue(name, value) {
        this.uniformValues[name] = value;
    }
    
    render() {
        if (!this.program) return;
        
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        this.gl.clearColor(0.0, 0.0, 0.0, 1.0);
        this.gl.clear(this.gl.COLOR_BUFFER_BIT);
        
        this.gl.useProgram(this.program);
        
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.vertexBuffer);
        this.gl.enableVertexAttribArray(this.uniformLocations.position);
        this.gl.vertexAttribPointer(this.uniformLocations.position, 2, this.gl.FLOAT, false, 0, 0);
        
        const currentTime = (Date.now() - this.startTime) / 1000.0;
        this.gl.uniform1f(this.uniformLocations.iTime, currentTime);
        this.gl.uniform3f(this.uniformLocations.iResolution, this.canvas.width, this.canvas.height, 1.0);
        this.gl.uniform4f(this.uniformLocations.iMouse, this.mouseX, this.mouseY, this.isMousePressed ? 1.0 : 0.0, 0.0);
        
        for (const [name, uniform] of Object.entries(this.customUniforms)) {
            const location = this.uniformLocations[name];
            const value = this.uniformValues[name];
            
            if (location !== null && location !== undefined) {
                switch (uniform.type) {
                    case 'float':
                        this.gl.uniform1f(location, value);
                        break;
                    case 'int':
                        this.gl.uniform1i(location, value);
                        break;
                    case 'vec2':
                        this.gl.uniform2f(location, value[0], value[1]);
                        break;
                    case 'vec3':
                        this.gl.uniform3f(location, value[0], value[1], value[2]);
                        break;
                    case 'vec4':
                        this.gl.uniform4f(location, value[0], value[1], value[2], value[3]);
                        break;
                    case 'bool':
                        this.gl.uniform1i(location, value ? 1 : 0);
                        break;
                }
            }
        }
        
        this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4);
    }
    
    animate() {
        this.render();
        requestAnimationFrame(() => this.animate());
    }
    
    showError(message) {
        const errorPanel = document.getElementById('error-panel');
        errorPanel.textContent = 'エラー: ' + message;
        errorPanel.style.display = 'block';
    }
    
    hideError() {
        const errorPanel = document.getElementById('error-panel');
        errorPanel.style.display = 'none';
    }
    
    setupEventListeners() {
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mouseX = e.clientX - rect.left;
            this.mouseY = this.canvas.height - (e.clientY - rect.top);
        });
        
        this.canvas.addEventListener('mousedown', () => {
            this.isMousePressed = true;
        });
        
        this.canvas.addEventListener('mouseup', () => {
            this.isMousePressed = false;
        });
        
        this.canvas.addEventListener('mouseleave', () => {
            this.isMousePressed = false;
        });
        
        const codeEditor = document.getElementById('code-editor');
        codeEditor.addEventListener('keydown', (e) => {
            if (e.key === 'Tab') {
                e.preventDefault();
                const start = e.target.selectionStart;
                const end = e.target.selectionEnd;
                e.target.value = e.target.value.substring(0, start) + '    ' + e.target.value.substring(end);
                e.target.selectionStart = e.target.selectionEnd = start + 4;
            }
            
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                compileShader();
            }
        });
    }
    
    updateInputsUI() {
        const container = document.getElementById('inputs-container');
        container.innerHTML = '';
        
        if (Object.keys(this.customUniforms).length === 0) {
            container.innerHTML = `
                <div class="input-group">
                    <label class="input-label">カスタムuniformが見つかりません</label>
                    <small style="color: #666; font-size: 11px;">シェーダーをコンパイルすると、カスタムuniform変数が自動的に検出され、ここにコントロールが表示されます。</small>
                </div>
            `;
            return;
        }
        
        for (const [name, uniform] of Object.entries(this.customUniforms)) {
            const inputGroup = this.createInputControl(name, uniform);
            container.appendChild(inputGroup);
        }
    }
    
    createInputControl(name, uniform) {
        const group = document.createElement('div');
        group.className = 'input-group';
        
        const label = document.createElement('label');
        label.className = 'input-label';
        label.textContent = `${name} (${uniform.type})`;
        group.appendChild(label);
        
        switch (uniform.type) {
            case 'float':
                return this.createFloatControl(group, name);
            case 'int':
                return this.createIntControl(group, name);
            case 'vec2':
                return this.createVec2Control(group, name);
            case 'vec3':
                return this.createVec3Control(group, name);
            case 'vec4':
                return this.createVec4Control(group, name);
            case 'bool':
                return this.createBoolControl(group, name);
            default:
                return group;
        }
    }
    
    createFloatControl(group, name) {
        const input = document.createElement('input');
        input.type = 'range';
        input.className = 'range-input';
        input.min = '0';
        input.max = '10';
        input.step = '0.1';
        input.value = this.uniformValues[name];
        
        const valueDisplay = document.createElement('div');
        valueDisplay.className = 'range-value';
        valueDisplay.textContent = this.uniformValues[name].toFixed(2);
        
        input.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            this.setUniformValue(name, value);
            valueDisplay.textContent = value.toFixed(2);
        });
        
        group.appendChild(input);
        group.appendChild(valueDisplay);
        return group;
    }
    
    createIntControl(group, name) {
        const input = document.createElement('input');
        input.type = 'range';
        input.className = 'range-input';
        input.min = '0';
        input.max = '10';
        input.step = '1';
        input.value = this.uniformValues[name];
        
        const valueDisplay = document.createElement('div');
        valueDisplay.className = 'range-value';
        valueDisplay.textContent = this.uniformValues[name];
        
        input.addEventListener('input', (e) => {
            const value = parseInt(e.target.value);
            this.setUniformValue(name, value);
            valueDisplay.textContent = value;
        });
        
        group.appendChild(input);
        group.appendChild(valueDisplay);
        return group;
    }
    
    createVec2Control(group, name) {
        const value = this.uniformValues[name];
        
        ['x', 'y'].forEach((component, index) => {
            const subLabel = document.createElement('div');
            subLabel.style.fontSize = '10px';
            subLabel.style.color = '#888';
            subLabel.style.marginTop = '5px';
            subLabel.textContent = component.toUpperCase();
            
            const input = document.createElement('input');
            input.type = 'range';
            input.className = 'range-input';
            input.min = '-5';
            input.max = '5';
            input.step = '0.1';
            input.value = value[index];
            
            const valueDisplay = document.createElement('div');
            valueDisplay.className = 'range-value';
            valueDisplay.textContent = value[index].toFixed(2);
            
            input.addEventListener('input', (e) => {
                const newValue = [...this.uniformValues[name]];
                newValue[index] = parseFloat(e.target.value);
                this.setUniformValue(name, newValue);
                valueDisplay.textContent = newValue[index].toFixed(2);
            });
            
            group.appendChild(subLabel);
            group.appendChild(input);
            group.appendChild(valueDisplay);
        });
        
        return group;
    }
    
    createVec3Control(group, name) {
        const value = this.uniformValues[name];
        
        ['r', 'g', 'b'].forEach((component, index) => {
            const subLabel = document.createElement('div');
            subLabel.style.fontSize = '10px';
            subLabel.style.color = '#888';
            subLabel.style.marginTop = '5px';
            subLabel.textContent = component.toUpperCase();
            
            const input = document.createElement('input');
            input.type = 'range';
            input.className = 'range-input';
            input.min = '0';
            input.max = '1';
            input.step = '0.01';
            input.value = value[index];
            
            const valueDisplay = document.createElement('div');
            valueDisplay.className = 'range-value';
            valueDisplay.textContent = value[index].toFixed(2);
            
            input.addEventListener('input', (e) => {
                const newValue = [...this.uniformValues[name]];
                newValue[index] = parseFloat(e.target.value);
                this.setUniformValue(name, newValue);
                valueDisplay.textContent = newValue[index].toFixed(2);
            });
            
            group.appendChild(subLabel);
            group.appendChild(input);
            group.appendChild(valueDisplay);
        });
        
        return group;
    }
    
    createVec4Control(group, name) {
        const value = this.uniformValues[name];
        
        ['r', 'g', 'b', 'a'].forEach((component, index) => {
            const subLabel = document.createElement('div');
            subLabel.style.fontSize = '10px';
            subLabel.style.color = '#888';
            subLabel.style.marginTop = '5px';
            subLabel.textContent = component.toUpperCase();
            
            const input = document.createElement('input');
            input.type = 'range';
            input.className = 'range-input';
            input.min = '0';
            input.max = '1';
            input.step = '0.01';
            input.value = value[index];
            
            const valueDisplay = document.createElement('div');
            valueDisplay.className = 'range-value';
            valueDisplay.textContent = value[index].toFixed(2);
            
            input.addEventListener('input', (e) => {
                const newValue = [...this.uniformValues[name]];
                newValue[index] = parseFloat(e.target.value);
                this.setUniformValue(name, newValue);
                valueDisplay.textContent = newValue[index].toFixed(2);
            });
            
            group.appendChild(subLabel);
            group.appendChild(input);
            group.appendChild(valueDisplay);
        });
        
        return group;
    }
    
    createBoolControl(group, name) {
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.className = 'input-control';
        input.checked = this.uniformValues[name];
        
        input.addEventListener('change', (e) => {
            this.setUniformValue(name, e.target.checked);
        });
        
        group.appendChild(input);
        return group;
    }
    
    loadDefaultShader() {
        const defaultShader = `uniform float intensity;
uniform vec3 color1;
uniform vec3 color2;

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    
    // カスタムカラーでのグラデーション
    vec3 col = mix(color1, color2, uv.x);
    
    // 中心からの距離
    vec2 center = vec2(0.5, 0.5);
    float dist = distance(uv, center);
    
    // 波紋効果（強度で調整可能）
    float wave = sin(dist * 20.0 - iTime * 5.0) * intensity;
    col += wave * 0.3;
    
    fragColor = vec4(col, 1.0);
}`;
        
        const codeEditor = document.getElementById('code-editor');
        if (codeEditor) {
            codeEditor.value = defaultShader;
            this.compileShader(defaultShader);
        }
    }
}

function compileShader() {
    const code = document.getElementById('code-editor').value;
    if (shaderEngine) {
        shaderEngine.compileShader(code);
    } else {
        console.error('Shader Engine not initialized');
    }
}

let shaderEngine;

window.addEventListener('DOMContentLoaded', () => {
    try {
        shaderEngine = new ShaderEngine();
    } catch (error) {
        console.error('Shader Engine initialization failed:', error);
        const errorPanel = document.getElementById('error-panel');
        if (errorPanel) {
            errorPanel.textContent = 'Shader Engine初期化エラー: ' + error.message;
            errorPanel.style.display = 'block';
        }
    }
});