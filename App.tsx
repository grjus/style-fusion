import React, { useState, useEffect } from 'react';
import { ImageUpload } from './components/ImageUpload';
import { Button } from './components/Button';
import { UploadedImage, GenerationStatus, HistoryItem } from './types';
import { generateImprintImage, fineTuneImage } from './services/geminiService';
import { Wand2, Download, AlertCircle, Layers, ImagePlus, Key, Palette, FileText, SlidersHorizontal, Plus, Clock } from 'lucide-react';

const App: React.FC = () => {
  const [referenceImage, setReferenceImage] = useState<UploadedImage | null>(null);
  const [featureImage, setFeatureImage] = useState<UploadedImage | null>(null);
  const [prompt, setPrompt] = useState<string>('');
  
  // History State (Replaces single result states)
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [selectedTabIndex, setSelectedTabIndex] = useState<number>(0);
  
  // Status & Metadata
  const [status, setStatus] = useState<GenerationStatus>(GenerationStatus.IDLE);
  const [designDNA, setDesignDNA] = useState<string | null>(null);
  const [fineTunePrompt, setFineTunePrompt] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [hasApiKey, setHasApiKey] = useState<boolean>(false);

  const MAX_HISTORY = 10;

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
        const hasKey = await (window as any).aistudio.hasSelectedApiKey();
        setHasApiKey(hasKey);
      } catch (e) {
        console.error("Failed to select key", e);
      }
    }
  };

  const handleError = (err: any) => {
    console.error(err);
    const errorMessage = err.message || "An unexpected error occurred.";
    setError(errorMessage);
    
    // Crucial fix for 403: Reset key state to force user to re-select
    if (errorMessage.includes("403") || errorMessage.includes("Permission denied") || errorMessage.includes("permission")) {
        setHasApiKey(false);
        setError("Permission Denied. Please select a valid paid API Key linked to a Google Cloud Project.");
    }
    setStatus(GenerationStatus.ERROR);
  };

  const handleGenerate = async () => {
    if (!referenceImage || !featureImage) return;

    if (!hasApiKey && (window as any).aistudio) {
        await handleSelectKey();
    }

    // Reset for new fusion
    setStatus(GenerationStatus.LOADING);
    setError(null);
    setHistory([]); 
    setDesignDNA(null);
    setFineTunePrompt('');
    setSelectedTabIndex(0);

    try {
      const result = await generateImprintImage(
        referenceImage.file,
        featureImage.file,
        prompt 
      );
      
      const newItem: HistoryItem = {
        id: crypto.randomUUID(),
        imageUrl: result.imageUrl,
        type: 'FUSION',
        timestamp: Date.now()
      };

      setHistory([newItem]);
      setDesignDNA(result.designDNA);
      setStatus(GenerationStatus.SUCCESS);
    } catch (err: any) {
      handleError(err);
    }
  };

  const handleFineTune = async () => {
    // We fine-tune based on the CURRENTLY SELECTED tab image
    const sourceImageItem = history[selectedTabIndex];

    if (!sourceImageItem || !fineTunePrompt) return;
    if (history.length >= MAX_HISTORY) {
        setError("Maximum history limit reached (10 images). Please start a new session.");
        return;
    }
    
    setStatus(GenerationStatus.LOADING);
    setError(null);

    try {
      const newImageUrl = await fineTuneImage(sourceImageItem.imageUrl, fineTunePrompt);
      
      const newItem: HistoryItem = {
        id: crypto.randomUUID(),
        imageUrl: newImageUrl,
        type: 'REFINEMENT',
        prompt: fineTunePrompt,
        timestamp: Date.now()
      };

      const newHistory = [...history, newItem];
      setHistory(newHistory);
      setSelectedTabIndex(newHistory.length - 1); // Auto-switch to new tab
      setFineTunePrompt(''); // Clear prompt
      setStatus(GenerationStatus.SUCCESS);
    } catch (err: any) {
      handleError(err);
    }
  };

  const downloadImage = (url: string, index: number) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = `style_fusion_${index + 1}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Helper to render the currently selected image
  const currentItem = history[selectedTabIndex];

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
                <p className="text-sm text-gray-500">Refine how the initial style is applied.</p>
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
                    isLoading={status === GenerationStatus.LOADING && history.length === 0}
                    fullWidth
                >
                    {status === GenerationStatus.LOADING && history.length === 0 ? 'Applying Style...' : 'Generate New Style'}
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
                    {error.includes("Permission Denied") && (
                        <button onClick={handleSelectKey} className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 mt-2">
                            Click here to re-select API Key
                        </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Output & History */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col min-h-[600px]">
              
              {/* Output Header with Tabs */}
              <div className="flex flex-col gap-4 mb-6">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                         Result Gallery <span className="text-gray-400 text-sm font-normal">({history.length}/{MAX_HISTORY})</span>
                    </h2>
                    {currentItem && (
                        <Button variant="secondary" onClick={() => downloadImage(currentItem.imageUrl, selectedTabIndex)} className="!py-1.5 !px-3 text-xs">
                            <Download size={14} className="mr-2" />
                            Download
                        </Button>
                    )}
                </div>

                {/* Tabs */}
                {history.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-gray-300">
                        {history.map((item, index) => (
                            <button
                                key={item.id}
                                onClick={() => setSelectedTabIndex(index)}
                                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap border
                                    ${selectedTabIndex === index 
                                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm' 
                                        : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                            >
                                {item.type === 'FUSION' ? <Layers size={14} /> : <SlidersHorizontal size={14} />}
                                {item.type === 'FUSION' ? 'Base Fusion' : `Edit ${index}`}
                            </button>
                        ))}
                    </div>
                )}
              </div>

              {/* Main Image Viewport */}
              <div className="flex-1 rounded-xl bg-gray-50 border-2 border-dashed border-gray-200 overflow-hidden flex items-center justify-center relative min-h-[400px]">
                {status === GenerationStatus.LOADING ? (
                  <div className="flex flex-col items-center justify-center p-8 animate-pulse">
                    <div className="w-16 h-16 bg-indigo-100 text-indigo-500 rounded-full flex items-center justify-center mb-4">
                      <Wand2 size={32} className="animate-spin-slow" />
                    </div>
                    <p className="text-lg font-medium text-gray-700">
                        {history.length > 0 ? 'Refining image...' : 'Creating style fusion...'}
                    </p>
                    <p className="text-sm text-gray-500 mt-2">
                        {history.length > 0 ? 'Applying your edits to the selected tab...' : 'Extracting DNA & processing geometry...'}
                    </p>
                  </div>
                ) : currentItem ? (
                  <div className="relative w-full h-full flex items-center justify-center">
                      <img
                        src={currentItem.imageUrl}
                        alt="Output"
                        className="w-full h-full object-contain max-h-[500px]"
                      />
                      {currentItem.prompt && (
                          <div className="absolute bottom-4 left-4 right-4 bg-black/60 backdrop-blur-sm text-white p-3 rounded-lg text-xs">
                              <span className="font-bold uppercase tracking-wider text-gray-300">Edit Prompt:</span> {currentItem.prompt}
                          </div>
                      )}
                  </div>
                ) : (
                  <div className="text-center p-8 text-gray-400">
                    <Layers size={48} className="mx-auto mb-4 opacity-20" />
                    <p className="text-lg font-medium">No results yet</p>
                    <p className="text-sm">Upload images to start the fusion process.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Fine Tuning Controls (Applies to CURRENTLY SELECTED tab) */}
            {history.length > 0 && history.length < MAX_HISTORY && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 animate-fade-in border-l-4 border-l-indigo-500">
                <div className="space-y-1 mb-4">
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <SlidersHorizontal size={20} className="text-indigo-500" />
                    Fine-Tune Selected Image
                  </h2>
                  <p className="text-sm text-gray-500">
                    This will create a <strong>new tab</strong> based on the image currently shown above.
                  </p>
                </div>
                
                <div className="flex gap-3">
                  <textarea
                    className="flex-1 px-4 py-3 rounded-xl border border-gray-300 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all resize-none text-gray-900 placeholder-gray-500 h-24"
                    placeholder="E.g., Make the floor lighter, add a plant in the corner..."
                    value={fineTunePrompt}
                    onChange={(e) => setFineTunePrompt(e.target.value)}
                  />
                  <div className="flex flex-col justify-end">
                     <Button 
                       onClick={handleFineTune} 
                       disabled={!fineTunePrompt || status === GenerationStatus.LOADING}
                       isLoading={status === GenerationStatus.LOADING}
                       className="h-12 px-8"
                     >
                       Refine
                       <Plus size={16} className="ml-2" />
                     </Button>
                  </div>
                </div>
              </div>
            )}
            
            {history.length >= MAX_HISTORY && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 text-yellow-800 text-sm flex items-center gap-3">
                    <Clock size={18} />
                    History limit reached. Please save your images and start a fresh session to continue generating.
                </div>
            )}

            {/* Design DNA Report Card */}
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