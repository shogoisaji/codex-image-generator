import type { GenerateImageParams } from '../../../shared/types';

const variationStyles = [
  '',
  'photorealistic, high detail, dramatic lighting',
  'watercolor painting, soft colors, artistic',
  'digital art, vibrant colors, modern',
  'oil painting, rich textures, classical',
  'anime illustration, bold lines, expressive',
  'pencil sketch, detailed shading',
  'pop art, bold colors, graphic design',
  'minimalist, clean lines, simple',
  'surrealist, dreamlike, imaginative',
];

export function buildGenerationPrompt({ prompt, aspectRatio, variation }: GenerateImageParams): string {
  const promptParts = [prompt];

  if (aspectRatio !== 'free') {
    promptParts.push(`Aspect ratio: ${aspectRatio}`);
  }

  if (variation > 1) {
    promptParts.push(`Art style: ${variationStyles[variation % variationStyles.length] ?? variationStyles[1]}`);
  }

  return promptParts.join('\n\n');
}
