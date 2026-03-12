// Image generation requires a visual AI model (DALL-E, Stable Diffusion, etc.).
// In CLI mode without these integrations, this is a stub.

export async function handleGenerateImage(input: Record<string, any>, _workspacePath: string): Promise<string> {
  const description: string = input.description;

  if (!description || typeof description !== 'string') {
    throw new Error('description must be a non-empty string');
  }

  return (
    `Image generation is not available in CLI mode.\n` +
    `Description: "${description}"\n\n` +
    `To generate images, integrate with an image generation API ` +
    `(OpenAI DALL-E, Stability AI, etc.).`
  );
}
