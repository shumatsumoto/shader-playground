# Shader Examples

## Shader Inputsデモ用サンプル

### 1. カスタムuniform変数を使ったデモ（デフォルト）
```glsl
uniform float intensity;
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
}
```

### 2. すべての型のテスト
```glsl
uniform float brightness;
uniform int pattern;
uniform vec2 offset;
uniform vec3 tint;
uniform vec4 colorMask;
uniform bool invert;

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = (fragCoord + offset) / iResolution.xy;
    
    vec3 col = vec3(0.0);
    
    if (pattern == 0) {
        col = vec3(uv.x, uv.y, 0.5);
    } else if (pattern == 1) {
        float d = distance(uv, vec2(0.5));
        col = vec3(sin(d * 10.0 + iTime));
    } else {
        col = 0.5 + 0.5 * cos(iTime + uv.xyx + vec3(0, 2, 4));
    }
    
    col *= tint * brightness;
    col = mix(col, colorMask.rgb, colorMask.a);
    
    if (invert) {
        col = 1.0 - col;
    }
    
    fragColor = vec4(col, 1.0);
}
```

## 基本的な色のサンプル

### 1. シンプルなグラデーション
```glsl
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec3 col = vec3(uv.x, uv.y, 0.5);
    fragColor = vec4(col, 1.0);
}
```

### 2. 時間によるアニメーション
```glsl
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec3 col = 0.5 + 0.5 * cos(iTime + uv.xyx + vec3(0, 2, 4));
    fragColor = vec4(col, 1.0);
}
```

### 3. 円形パターン
```glsl
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec2 center = vec2(0.5, 0.5);
    float dist = distance(uv, center);
    
    float circle = smoothstep(0.3, 0.32, dist);
    vec3 col = vec3(1.0 - circle);
    
    fragColor = vec4(col, 1.0);
}
```

### 4. 波紋効果
```glsl
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec2 center = vec2(0.5, 0.5);
    float dist = distance(uv, center);
    
    float wave = sin(dist * 20.0 - iTime * 5.0) * 0.5 + 0.5;
    vec3 col = vec3(wave);
    
    fragColor = vec4(col, 1.0);
}
```

### 5. マウス追従効果
```glsl
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec2 mouse = iMouse.xy / iResolution.xy;
    
    float dist = distance(uv, mouse);
    float effect = 1.0 - smoothstep(0.0, 0.3, dist);
    
    vec3 col = vec3(effect, effect * 0.5, effect * 0.8);
    fragColor = vec4(col, 1.0);
}
```

## 使い方

1. 上記のサンプルコードをコピーして、エディタに貼り付けます
2. 「コンパイル & 実行」ボタンをクリックするか、Ctrl+Enter（Mac: Cmd+Enter）を押します
3. プレビューで結果を確認できます

## キーボードショートカット

- `Tab`: インデント挿入
- `Ctrl+Enter` (Mac: `Cmd+Enter`): コンパイル & 実行
