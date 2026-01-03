import React, { useState, useEffect } from 'react';
import { ImageUpload } from './components/ImageUpload';
import { Button } from './components/Button';
import { UploadedImage, GenerationStatus } from './types';
import { generateImprintImage, fineTuneImage } from './services/geminiService';
import { Wand2, Download, AlertCircle, Layers, ImagePlus, Key, Palette, FileText, SlidersHorizontal, Sparkles } from 'lucide-react';

const App: React.FC = () => {
  const [referenceImage, setReferenceImage] = useState<UploadedImage | null>(null);
  const [featureImage, setFeatureImage] = useState<UploadedImage | null>(null);
  const [prompt, setPrompt] = useState<string>('');
  
  // Main Generation State
  const [status, setStatus] = useState<GenerationStatus>(GenerationStatus.IDLE);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [designDNA, setDesignDNA] = useState<string | null>(null);
  
  // Fine-Tuning State
  const [fineTunePrompt, setFineTunePrompt] = useState<string>('');
  const [fineTuneStatus, setFineTuneStatus] = useState<GenerationStatus>(GenerationStatus.IDLE);
  const [fineTunedImage, setFineTunedImage] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [hasApiKey, setHasApiKey] = useState<boolean>(false);

  useEffect(() => {
    const checkApiKey = async () => {
      if ((window as any).aistudio) {
        const hasKey = await (window as any).aistudio.hasSelectedApiKey();
        setHasApiKey(hasKey);
      }
    };
    checkApiKey();
  }, []);

  const handleSelectKey = async () => {
    if ((window as any).aistudio) {
      try {
        await (window as any).aistudio.openSelectKey();
        setHasApiKey(true);
      } catch (e) {
        console.error("Failed to select key", e);
      }
    }
  };

  const handleGenerate = async () => {
    if (!referenceImage || !featureImage) return;

    if (!hasApiKey && (window as any).aistudio) {
        await handleSelectKey();
    }

    // Reset Main State
    setStatus(GenerationStatus.LOADING);
    setError(null);
    setResultImage(null);
    setDesignDNA(null);
    
    // Reset Fine-Tune State
    setFineTunePrompt('');
    setFineTunedImage(null);
    setFineTuneStatus(GenerationStatus.IDLE);

    try {
      const result = await generateImprintImage(
        referenceImage.file,
        featureImage.file,
        prompt 
      );
      setResultImage(result.imageUrl);
      setDesignDNA(result.designDNA);
      setStatus(GenerationStatus.SUCCESS);
    } catch (err: any) {
      console.error(err);
      const errorMessage = err.message || "An unexpected error occurred.";
      setError(errorMessage);
      
      if (errorMessage.includes("Permission denied") || errorMessage.includes("403")) {
          setHasApiKey(false);
      }
      setStatus(GenerationStatus.ERROR);
    }
  };

  const handleFineTune = async () => {
    if (!resultImage || !fineTunePrompt) return;
    
    setFineTuneStatus(GenerationStatus.LOADING);
    setError(null); // Clear main errors if any, or maybe we need a fine-tune specific error state? 
    // For simplicity, using global error for now, but usually better to separate.

    try {
      // Always fine-tune based on the ORIGINAL result image to maintain quality
      const newImage = await fineTuneImage(resultImage, fineTunePrompt);
      setFineTunedImage(newImage);
      setFineTuneStatus(GenerationStatus.SUCCESS);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to fine-tune image.");
      setFineTuneStatus(GenerationStatus.ERROR);
    }
  };

  const downloadImage = (url: string, filename: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-[#F0F2F5] pb-12">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-100 rounded-lg text-indigo-600">
              <Palette size={24} />
            </div>
            <h1 className="text-xl font-bold text-gray-900 tracking-tight">StyleFusion AI</h1>
          </div>
          {!hasApiKey && (
             <button onClick={handleSelectKey} className="text-sm text-indigo-600 font-medium hover:text-indigo-800 flex items-center gap-2">
                 <Key size={16} />
                 Select API Key
             </button>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Inputs */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Input Card */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-6">
              <div className="space-y-1">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <ImagePlus size={20} className="text-indigo-500" />
                  Input Images
                </h2>
                <p className="text-sm text-gray-500">Define the structure and the style.</p>
              </div>

              <ImageUpload
                id="ref-upload"
                label="Reference Image (Base Structure)"
                subLabel="Perspective & layout will be preserved"
                image={referenceImage}
                onImageChange={setReferenceImage}
              />

              <ImageUpload
                id="feat-upload"
                label="Inspiration Image (Style Source)"
                subLabel="Colors, materials & vibe will be copied"
                image={featureImage}
                onImageChange={setFeatureImage}
              />
            </div>

            {/* Prompt Card */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
               <div className="space-y-1">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Wand2 size={20} className="text-indigo-500" />
                  Style Instructions (Optional)
                </h2>
                <p className="text-sm text-gray-500">Refine how the style is applied.</p>
              </div>

              <div>
                <textarea
                  className="w-full h-32 px-4 py-3 rounded-xl border border-gray-300 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all resize-none text-gray-900 placeholder-gray-500"
                  placeholder="E.g., Use the wood texture from the inspiration for the floor, but keep the walls white. Make the lighting warmer."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                />
              </div>

              {hasApiKey ? (
                <Button
                    onClick={handleGenerate}
                    disabled={!referenceImage || !featureImage}
                    isLoading={status === GenerationStatus.LOADING}
                    fullWidth
                >
                    {status === GenerationStatus.LOADING ? 'Applying Style...' : 'Generate New Style'}
                </Button>
              ) : (
                <div className="space-y-3">
                    <Button
                        onClick={handleSelectKey}
                        fullWidth
                        className="bg-gray-800 hover:bg-gray-900"
                    >
                        <Key size={18} className="mr-2" />
                        Select API Key to Start
                    </Button>
                    <p className="text-xs text-center text-gray-500">
                        High-quality 2K generation requires a paid API key from a Google Cloud Project.
                        <br/>
                        <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">
                            Learn more about billing
                        </a>
                    </p>
                </div>
              )}

              {error && (
                <div className="p-4 bg-red-50 border border-red-100 rounded-xl flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm text-red-700">{error}</p>
                    {error.includes("Permission denied") && (
                        <button onClick={handleSelectKey} className="text-xs text-red-600 underline mt-1">
                            Try selecting a different API Key
                        </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Output & DNA Report */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            
            {/* 1. Main Result Card */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col min-h-[500px]">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-semibold text-gray-900">Fusion Result</h2>
                {resultImage && (
                  <Button variant="secondary" onClick={() => downloadImage(resultImage, 'style_fusion_original.png')} className="!py-2 !px-4 text-sm">
                    <Download size={16} className="mr-2" />
                    Download
                  </Button>
                )}
              </div>

              <div className="flex-1 rounded-xl bg-gray-50 border-2 border-dashed border-gray-200 overflow-hidden flex items-center justify-center relative min-h-[400px]">
                {status === GenerationStatus.LOADING ? (
                  <div className="flex flex-col items-center justify-center p-8 animate-pulse">
                    <div className="w-16 h-16 bg-indigo-100 text-indigo-500 rounded-full flex items-center justify-center mb-4">
                      <Wand2 size={32} className="animate-spin-slow" />
                    </div>
                    <p className="text-lg font-medium text-gray-700">Applying Style Transfer...</p>
                    <p className="text-sm text-gray-500 mt-2">Extracting palette & preserving geometry...</p>
                  </div>
                ) : resultImage ? (
                  <img
                    src={resultImage}
                    alt="Generated Output"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-center p-8 text-gray-400">
                    <Layers size={48} className="mx-auto mb-4 opacity-20" />
                    <p className="text-lg font-medium">No output generated yet</p>
                    <p className="text-sm">Upload images to transfer the look and feel.</p>
                  </div>
                )}
              </div>
            </div>
            
            {/* 2. Fine Tuning Control Card */}
            {resultImage && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 animate-fade-in border-l-4 border-l-indigo-500">
                <div className="space-y-1 mb-4">
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <SlidersHorizontal size={20} className="text-indigo-500" />
                    Fine-Tune & Edit
                  </h2>
                  <p className="text-sm text-gray-500">
                    Describe specific changes to apply to the Fusion Result above.
                  </p>
                </div>
                
                <div className="flex gap-3">
                  <textarea
                    className="flex-1 px-4 py-3 rounded-xl border border-gray-300 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all resize-none text-gray-900 placeholder-gray-500 h-24"
                    placeholder="E.g., Make the floor lighter, add a plant in the corner, change the wall color to navy blue..."
                    value={fineTunePrompt}
                    onChange={(e) => setFineTunePrompt(e.target.value)}
                  />
                  <div className="flex flex-col justify-end">
                     <Button 
                       onClick={handleFineTune} 
                       disabled={!fineTunePrompt || fineTuneStatus === GenerationStatus.LOADING}
                       isLoading={fineTuneStatus === GenerationStatus.LOADING}
                       className="h-12"
                     >
                       Refine
                     </Button>
                  </div>
                </div>
              </div>
            )}

            {/* 3. Refined Result Card (Only visible when active or done) */}
            {(fineTunedImage || fineTuneStatus === GenerationStatus.LOADING) && (
                 <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col min-h-[500px] animate-fade-in border-t-4 border-t-purple-500">
                 <div className="flex items-center justify-between mb-6">
                   <div className="flex items-center gap-2">
                        <Sparkles size={20} className="text-purple-500" />
                        <h2 className="text-lg font-semibold text-gray-900">Refined Result</h2>
                   </div>
                   {fineTunedImage && (
                     <Button variant="secondary" onClick={() => downloadImage(fineTunedImage, 'style_fusion_refined.png')} className="!py-2 !px-4 text-sm">
                       <Download size={16} className="mr-2" />
                       Download
                     </Button>
                   )}
                 </div>
   
                 <div className="flex-1 rounded-xl bg-gray-50 border-2 border-dashed border-gray-200 overflow-hidden flex items-center justify-center relative min-h-[400px]">
                   {fineTuneStatus === GenerationStatus.LOADING ? (
                     <div className="flex flex-col items-center justify-center p-8 animate-pulse">
                       <div className="w-16 h-16 bg-purple-100 text-purple-500 rounded-full flex items-center justify-center mb-4">
                         <SlidersHorizontal size={32} className="animate-spin-slow" />
                       </div>
                       <p className="text-lg font-medium text-gray-700">Refining Image...</p>
                       <p className="text-sm text-gray-500 mt-2">Adjusting details based on your feedback...</p>
                     </div>
                   ) : fineTunedImage ? (
                     <img
                       src={fineTunedImage}
                       alt="Fine Tuned Output"
                       className="w-full h-full object-contain"
                     />
                   ) : null}
                 </div>
               </div>
            )}

            {/* 4. Design DNA Report Card */}
            {designDNA && (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 animate-fade-in">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="p-1.5 bg-indigo-50 rounded-md text-indigo-600">
                            <FileText size={20} />
                        </div>
                        <h2 className="text-lg font-semibold text-gray-900">Extracted Design DNA</h2>
                    </div>
                    <div className="bg-gray-50 rounded-xl p-5 border border-gray-200 text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                        {designDNA}
                    </div>
                </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;