
import React, { useState, useEffect } from 'react';
import { AIStatus, CadFile } from '../types';
import { geminiService } from '../services/geminiService';
import { useToast } from '../contexts/ToastContext';
import { useSession } from '../contexts/SessionContext';

// --- Helper Components (moved outside for performance) ---

const FileList: React.FC<{ files: CadFile[] | null, onDownload: (fileName: string) => void }> = ({ files, onDownload }) => {
    if (!files) return null;
    return (
        <div className="space-y-3 mt-4">
            {files.map((file, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-md border border-gray-200 dark:border-gray-600">
                    <div>
                        <p className="font-mono font-medium text-primary-600 dark:text-primary-400">{file.fileName}</p>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{file.description}</p>
                    </div>
                    <button onClick={() => onDownload(file.fileName)} className="btn-secondary">Download</button>
                </div>
            ))}
        </div>
    );
};

const AnalysisInsight: React.FC<{ steps: number }> = ({ steps }) => {
    const angularResolution = (360 / steps).toFixed(1);
    let recommendation = '';
    let level = '';

    if (steps <= 8) {
        level = 'Basic Resolution';
        recommendation = 'Suitable for visualizing the general flow path and estimating average performance. May miss finer pulsation effects.';
    } else if (steps <= 16) {
        level = 'Good Resolution';
        recommendation = 'Provides a solid balance for accurately calculating the performance curve and capturing dominant pressure and torque pulsations.';
    } else {
        level = 'High Resolution';
        recommendation = 'Ideal for detailed analysis of pressure ripple, torque variation, and investigating subtle, high-frequency phenomena. This will significantly increase total simulation time.';
    }

    return (
        <div className="mt-4 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-700">
            <h5 className="font-semibold text-blue-800 dark:text-blue-200">Analysis Insight</h5>
            <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                <span className="font-bold">{steps} steps</span> provides an angular resolution of <span className="font-bold">{angularResolution}°</span> per simulation.
            </p>
            <p className="text-sm text-blue-700 dark:text-blue-300 mt-2">
                <span className="font-semibold">{level}:</span> {recommendation}
            </p>
        </div>
    );
};

// --- Main CadGeneration Component ---

export const CadGeneration: React.FC = () => {
    const { session, updateSession, setAiStatus } = useSession();
    const { pumpDesign, selectedSimulations, simulationFiles, conceptualComponentFiles, manufacturingComponentFiles, manufacturingParameters, selectionConfirmed } = session;
    
    const [isGeneratingSim, setIsGeneratingSim] = useState(false);
    const [isGeneratingConceptual, setIsGeneratingConceptual] = useState(false);
    const [isGeneratingManufacturing, setIsGeneratingManufacturing] = useState(false);

    const [includeExtensions, setIncludeExtensions] = useState(true);
    const [generateRotatedVolumes, setGenerateRotatedVolumes] = useState(false);
    const [rotationSteps, setRotationSteps] = useState(12);
    const { showToast } = useToast();

    const hasCfdAnalysis = selectedSimulations.some(sim => sim.toLowerCase().includes('cfd'));

    const handleGenerateSimGeometry = async () => {
        setIsGeneratingSim(true);
        setAiStatus(AIStatus.Processing);
        try {
            const result = await geminiService.generateSimulationGeometry(selectedSimulations, includeExtensions, generateRotatedVolumes, rotationSteps);
            updateSession({ simulationFiles: result });
            setAiStatus(AIStatus.Success);
            showToast('Simulation geometry generated.', 'success');
        } catch (error) {
            console.error("Error generating simulation geometry:", error);
            setAiStatus(AIStatus.Error);
            showToast('Failed to generate simulation geometry.', 'error');
        } finally {
            setIsGeneratingSim(false);
        }
    };

    const handleGenerateComponentGeometry = async (isManufacturing: boolean) => {
        const setLoading = isManufacturing ? setIsGeneratingManufacturing : setIsGeneratingConceptual;
        setLoading(true);
        setAiStatus(AIStatus.Processing);
        try {
            const { files, parameters } = await geminiService.generateComponentGeometry(pumpDesign, isManufacturing);
            if (isManufacturing) {
                updateSession({ manufacturingComponentFiles: files, manufacturingParameters: parameters });
            } else {
                updateSession({ conceptualComponentFiles: files });
            }
            setAiStatus(AIStatus.Success);
            showToast(`${isManufacturing ? 'Manufacturing' : 'Conceptual'} CAD generated.`, 'success');
        } catch (error) {
            console.error(`Error generating ${isManufacturing ? 'manufacturing' : 'conceptual'} geometry:`, error);
            setAiStatus(AIStatus.Error);
            showToast(`Failed to generate ${isManufacturing ? 'manufacturing' : 'conceptual'} CAD.`, 'error');
        } finally {
            setLoading(false);
        }
    };
    
    const handleDownload = (fileName: string) => {
        showToast(`Download initiated for: ${fileName}`, 'info');
    };
    
    useEffect(() => {
        if (!hasCfdAnalysis) {
            setIncludeExtensions(false);
            setGenerateRotatedVolumes(false);
        }
    }, [hasCfdAnalysis]);

    useEffect(() => {
        const styleId = 'toggle-switch-styles';
        if (document.getElementById(styleId)) return;

        const toggleStyles = `
            input:checked ~ .dot {
                transform: translateX(100%);
                background-color: #3b82f6; /* primary-500 */
            }
        `;
        const toggleStyleSheet = document.createElement("style");
        toggleStyleSheet.id = styleId;
        toggleStyleSheet.innerText = toggleStyles;
        document.head.appendChild(toggleStyleSheet);

        return () => {
            const styleElement = document.getElementById(styleId);
            if (styleElement) {
                document.head.removeChild(styleElement);
            }
        };
    }, []);


    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            {/* Section 1: Simulation Geometry */}
            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md h-full">
                <h3 className="font-semibold text-xl mb-4 text-primary-700 dark:text-primary-300">Geometry for Simulation (CFD)</h3>
                <div className="space-y-4">
                    <h4 className="font-semibold text-lg">Options</h4>
                    {hasCfdAnalysis ? (
                        <>
                            <label htmlFor="extensions-toggle" className="flex items-center p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700">
                                <div className="relative">
                                    <input type="checkbox" id="extensions-toggle" className="sr-only" checked={includeExtensions} onChange={() => setIncludeExtensions(!includeExtensions)} />
                                    <div className="block bg-gray-600 w-14 h-8 rounded-full"></div>
                                    <div className="dot absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition"></div>
                                </div>
                                <div className="ml-3 text-gray-700 dark:text-gray-300 font-medium">Inlet/Outlet Extensions</div>
                            </label>
                            <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50">
                                <label htmlFor="quasi-transient-toggle" className="flex items-center cursor-pointer">
                                    <div className="relative">
                                        <input type="checkbox" id="quasi-transient-toggle" className="sr-only" checked={generateRotatedVolumes} onChange={() => setGenerateRotatedVolumes(!generateRotatedVolumes)} />
                                        <div className="block bg-gray-600 w-14 h-8 rounded-full"></div>
                                        <div className="dot absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition"></div>
                                    </div>
                                    <div className="ml-3 text-gray-700 dark:text-gray-300 font-medium">Quasi-Transient Analysis</div>
                                </label>
                                {generateRotatedVolumes && (
                                    <div className="mt-4">
                                        <label htmlFor="rotation-steps" className="block text-sm font-medium mb-2">Rotation Steps: {rotationSteps}</label>
                                        <input id="rotation-steps" type="range" min="4" max="24" step="4" value={rotationSteps} onChange={(e) => setRotationSteps(parseInt(e.target.value))} className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-600" />
                                        <AnalysisInsight steps={rotationSteps} />
                                    </div>
                                )}
                            </div>
                            <button onClick={handleGenerateSimGeometry} disabled={isGeneratingSim} className="btn-primary w-full mt-4">
                                {isGeneratingSim ? 'Generating...' : 'Generate Simulation Geometry'}
                            </button>
                        </>
                    ) : (
                        <p className="text-sm text-gray-500 dark:text-gray-400 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">No CFD analysis selected. Simulation geometry options are not applicable.</p>
                    )}
                </div>
                 {!simulationFiles ? (
                     <div className="flex items-center justify-center h-48 mt-4 p-8 bg-gray-50 dark:bg-gray-700/50 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600">
                        <p className="text-center text-gray-500 dark:text-gray-400">Generated simulation files will appear here.</p>
                    </div>
                 ) : <FileList files={simulationFiles} onDownload={handleDownload} />}
            </div>

             {/* Section 2: Component Geometry */}
            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md space-y-6 h-full">
                <h3 className="font-semibold text-xl text-primary-700 dark:text-primary-300">Geometry for Manufacturing & Design (CAD)</h3>
                
                {/* Subsection 2a: Conceptual */}
                <div className="p-4 bg-gray-50 dark:bg-gray-900/40 rounded-lg">
                    <div className="flex flex-col md:flex-row gap-4 items-center">
                        <div className="flex-grow">
                            <h4 className="font-semibold text-lg">Conceptual CAD Export</h4>
                            <p className="text-sm text-gray-600 dark:text-gray-400">For design review, space claims, and integration into larger assemblies. Not validated for manufacturing.</p>
                        </div>
                        <button onClick={() => handleGenerateComponentGeometry(false)} disabled={isGeneratingConceptual} className="btn-secondary w-full md:w-auto flex-shrink-0">
                            {isGeneratingConceptual ? 'Generating...' : 'Generate Conceptual CAD'}
                        </button>
                    </div>
                     <FileList files={conceptualComponentFiles} onDownload={handleDownload} />
                </div>
                {/* Subsection 2b: Manufacturing */}
                 <div className={`p-4 rounded-lg transition-opacity duration-300 ${!selectionConfirmed ? 'bg-gray-100 dark:bg-gray-900/20 opacity-60' : 'bg-green-50 dark:bg-green-900/30'}`}>
                    <div className="flex flex-col md:flex-row gap-4 items-center">
                        <div className="flex-grow">
                            <h4 className="font-semibold text-lg">Validated Manufacturing Export (CNC)</h4>
                            {!selectionConfirmed ? (
                                <p className="text-sm text-yellow-700 dark:text-yellow-300">
                                    <span className="font-bold">LOCKED:</span> Manufacturing export requires a confirmed simulation plan from the "Analysis" tab to ensure design validation.
                                </p>
                            ) : (
                                 <p className="text-sm text-green-700 dark:text-green-200">
                                    <span className="font-bold">UNLOCKED:</span> Design has a confirmed analysis plan and is ready for manufacturing file generation.
                                </p>
                            )}
                        </div>
                        <button onClick={() => handleGenerateComponentGeometry(true)} disabled={isGeneratingManufacturing || !selectionConfirmed} className="btn-primary w-full md:w-auto flex-shrink-0">
                            {isGeneratingManufacturing ? 'Generating...' : 'Generate Manufacturing Files'}
                        </button>
                    </div>
                    <FileList files={manufacturingComponentFiles} onDownload={handleDownload} />
                    {manufacturingParameters && (
                        <div className="mt-4 pt-4 border-t border-green-200 dark:border-green-800">
                            <h4 className="font-semibold text-lg text-green-800 dark:text-green-200">CNC Setup Datasheet</h4>
                            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                                <div className="p-3 bg-white dark:bg-gray-700/50 rounded-md">
                                    <p className="text-gray-500 dark:text-gray-400">Eccentricity (e)</p>
                                    <p className="font-bold text-lg text-primary-600 dark:text-primary-300">{manufacturingParameters.eccentricity} mm</p>
                                </div>
                                <div className="p-3 bg-white dark:bg-gray-700/50 rounded-md">
                                    <p className="text-gray-500 dark:text-gray-400">Rotor Pitch (Pr)</p>
                                    <p className="font-bold text-lg text-primary-600 dark:text-primary-300">{manufacturingParameters.rotorPitch} mm</p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

        </div>
    );
};
