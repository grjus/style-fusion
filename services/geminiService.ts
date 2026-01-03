import { GoogleGenAI } from "@google/genai";

const fileToPart = async (file: File): Promise<{ mimeType: string; data: string }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = (reader.result as string).split(',')[1];
      resolve({
        mimeType: file.type,
        data: base64String,
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

const base64ToPart = (dataUrl: string): { mimeType: string; data: string } => {
  const [header, base64Data] = dataUrl.split(',');
  const mimeType = header.match(/:(.*?);/)?.[1] || 'image/png';
  return {
    mimeType,
    data: base64Data
  };
};

/**
 * Step 1: Analyze the Inspiration Image.
 * We extract a detailed "Design DNA" covering materials, lighting, colors, and emotional vibe.
 * This step looks ONLY at the inspiration image to get a pure style extraction.
 */
const analyzeInspirationStyle = async (
  ai: GoogleGenAI,
  inspirationPart: { mimeType: string; data: string }
): Promise<string> => {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        { text: "Inspiration Image (Style Source):" },
        { inlineData: inspirationPart },
        { text: `Role: Senior Art Director / Interior Designer.
        
        Task: Analyze this image and generate a comprehensive 'Design DNA Report'.
        
        Please provide a detailed breakdown of:
        1. **Color Palette**: List dominant colors (Hex codes or specific names like 'Sage Green') and accent colors.
        2. **Material Library**: 
           - Dominant materials (e.g., "Wide-plank white oak flooring", "Raw concrete", "Velvet").
           - Accent materials (e.g., "Brushed brass hardware", "Linen curtains").
           - Texture details (matte, glossy, distressed, polished).
        3. **Lighting & Atmosphere**: 
           - Light quality (warm tungsten, cool daylight, soft diffuse, dramatic contrast).
           - Emotional vibe (cozy, sterile, moody, luxurious, rustic).
        4. **Key Stylistic Elements**: Specific decorative traits that define this style.
        
        Output Format: A structured, descriptive report.` }
      ]
    }
  });

  const text = response.text;
  if (!text) {
    throw new Error("Failed to analyze inspiration style.");
  }
  return text;
};

export const generateImprintImage = async (
  referenceFile: File,
  inspirationFile: File,
  instruction: string
): Promise<{ imageUrl: string; designDNA: string }> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing. Please set the API_KEY environment variable.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const referencePart = await fileToPart(referenceFile);
  const inspirationPart = await fileToPart(inspirationFile);

  // Step 1: Analyze Inspiration (Get the Style Recipe)
  let designDNA = "";
  try {
    console.log("Analyzing Inspiration Style...");
    designDNA = await analyzeInspirationStyle(ai, inspirationPart);
    console.log("Design DNA:", designDNA);
  } catch (error) {
    console.warn("Style analysis failed, falling back to raw instruction.", error);
    designDNA = "Apply the style, materials, and lighting from the inspiration image.";
  }

  // Step 2: Execution (Apply Recipe to Rigid Structure)
  // We strictly supply ONLY the reference image (Geometry) and the text description (Style).
  // We DO NOT supply the inspiration image here to prevent the model from copying geometry/shapes from it.
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-image-preview',
    contents: {
      parts: [
        { text: "IMAGE 1 (REFERENCE - GEOMETRY ANCHOR):" },
        { inlineData: referencePart },
        { text: `TASK: Photorealistic Style Transfer (Texture Projection).
        
        GOAL: Re-render IMAGE 1 by applying the specific "Design DNA" described below.
        
        DESIGN DNA (STYLE RECIPE):
        ${designDNA}
        
        USER INSTRUCTIONS:
        ${instruction}
        
        STRICT CONSTRAINTS (GEOMETRY LOCK):
        1. **IMMUTABLE GEOMETRY**: The structure of IMAGE 1 is LOCKED. Do not move, resize, add, or delete any objects.
        2. **PERSPECTIVE PRESERVATION**: The camera angle, vanishing points, and object dimensions must remain EXACTLY identical to IMAGE 1.
        3. **MATERIAL REPLACEMENT**: 
           - Replace the *surfaces* of IMAGE 1 with the materials listed in the Design DNA.
           - Example: If IMAGE 1 has a wooden floor, replace the wood texture with the floor material from the Design DNA.
           - Example: If IMAGE 1 has walls, paint them with the dominant color from the Design DNA.
        4. **LIGHTING ADAPTATION**: Update the lighting *mood* (temperature/softness) to match the Design DNA, but respect the physical geometry of IMAGE 1 for shadow casting.
        
        OUTPUT: A photorealistic image of the room from IMAGE 1, appearing as if it was renovated using the materials and style described in the Design DNA.` }
      ]
    },
    config: {
      imageConfig: {
        imageSize: '2K' 
      }
    }
  });

  const candidates = response.candidates;
  if (!candidates || candidates.length === 0) {
    throw new Error("No response candidates returned from Gemini.");
  }

  const parts = candidates[0].content.parts;
  let outputImageUrl = "";

  for (const part of parts) {
    if (part.inlineData && part.inlineData.data) {
      outputImageUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      break;
    }
  }

  if (!outputImageUrl) {
    const textPart = parts.find(p => p.text);
    if (textPart) {
      throw new Error(`Model returned text instead of image: ${textPart.text}`);
    }
    throw new Error("Model did not return a valid image.");
  }

  return { imageUrl: outputImageUrl, designDNA };
};

/**
 * Step 3: Fine-Tune / Edit.
 * Takes the result of the fusion and applies specific edits.
 */
export const fineTuneImage = async (
  currentImageBase64: string,
  instruction: string
): Promise<string> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const imagePart = base64ToPart(currentImageBase64);

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-image-preview',
    contents: {
      parts: [
        { inlineData: imagePart },
        { text: `TASK: Image Editing / Fine-Tuning.
        
        INSTRUCTION: ${instruction}
        
        CONSTRAINTS:
        1. Modify ONLY what is requested in the instruction.
        2. Keep the rest of the image (perspective, lighting, unaffected objects) EXACTLY the same.
        3. Maintain photorealism.
        ` }
      ]
    },
    config: {
      imageConfig: {
        imageSize: '2K'
      }
    }
  });

  const candidates = response.candidates;
  if (!candidates || candidates.length === 0) {
    throw new Error("No response from Gemini.");
  }

  const parts = candidates[0].content.parts;
  for (const part of parts) {
    if (part.inlineData && part.inlineData.data) {
      return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    }
  }

  throw new Error("Model did not return a valid image.");
};