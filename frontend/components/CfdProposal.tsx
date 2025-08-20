

import React, { useState, useEffect } from 'react';
import { AIStatus } from '../types';
import type { SimulationCase, DesignSession, PerformanceCurveData } from '../types';
import { geminiService } from '../services/geminiService';
import { useToast } from '../contexts/ToastContext';
import { useSession } from '../contexts/SessionContext';
import { PerformanceChart } from './PerformanceChart';

// --- Helper Components (moved outside for performance) ---

const commonInputClasses = "bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white dark:focus:ring-primary-500 dark:focus:border-primary-500 disabled:cursor-not-allowed disabled:bg-gray-200 dark:disabled:bg-gray-800";

const ReadOnlyDisplay: React.FC<{ label: string; value: string; unit: string; }> = ({ label, value, unit }) => (
    <div className="p-3 bg-gray-100 dark:bg-gray-800 rounded-md text-center">
        <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
        <p className="font-semibold text-lg text-gray-800 dark:text-gray-200">{value} <span className="text-sm font-normal">{unit}</span></p>
    </div>
);

const Slider: React.FC<{
    label: string;
    unit: string;
    value: number;
    min: number;
    max: number;
    step: number;
    onChange: (value: number) => void;
}> = ({ label, unit, value, min, max, step, onChange }) => {
    return (
        <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{label} <span className="text-gray-500">({unit})</span></label>
            <div className="flex items-center gap-4">
                <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={value}
                    onChange={(e) => onChange(Number(e.target.value))}
                    className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-600"
                />
                <div className={`${commonInputClasses} w-24 text-center font-semibold`}>{value}</div>
            </div>
        </div>
    );
};

const InfoBox: React.FC<{ label: string; value: string }> = ({ label, value }) => (
    <div className="p-3 bg-gray-50 dark:bg-gray-700/50 rounded-md">
        <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
        <p className="font-semibold text-gray-800 dark:text-gray-200">{value}</p>
    </div>
);

const AccordionItem: React.FC<{
    caseData: SimulationCase,
    index: number,
    isOpen: boolean,
    onToggle: () => void,
    isSelected: boolean,
    onSelectToggle: () => void,
    onUpdateCase?: (id: string, field: keyof SimulationCase, value: string) => void
}> = ({ caseData, index, isOpen, onToggle, isSelected, onSelectToggle, onUpdateCase }) => {

    const renderContent = () => {
        if (caseData.isCustom && onUpdateCase) {
            return (
                 <div className="space-y-4">
                    <input
                        type="text"
                        value={caseData.title}
                        onChange={(e) => onUpdateCase(caseData.id, 'title', e.target.value)}
                        placeholder="Custom Analysis Title"
                        className="w-full p-2 rounded bg-gray-50 dark:bg-gray-600 border border-gray-300 dark:border-gray-500"
                        onClick={e => e.stopPropagation()}
                    />
                    <textarea
                        value={caseData.description}
                        onChange={(e) => onUpdateCase(caseData.id, 'description', e.target.value)}
                        placeholder="Describe the objective of this custom analysis..."
                        rows={3}
                        className="w-full p-2 rounded bg-gray-50 dark:bg-gray-600 border border-gray-300 dark:border-gray-500"
                        onClick={e => e.stopPropagation()}
                    />
                     <textarea
                        value={caseData.expectedResults.join('\n')}
                        onChange={(e) => onUpdateCase(caseData.id, 'expectedResults', e.target.value)}
                        placeholder="List expected results, one per line..."
                        rows={3}
                        className="w-full p-2 rounded bg-gray-50 dark:bg-gray-600 border border-gray-300 dark:border-gray-500"
                        onClick={e => e.stopPropagation()}
                    />
                </div>
            )
        }
        return (
            <div className="space-y-6 text-sm">
                <p className="italic text-gray-600 dark:text-gray-400">{caseData.description}</p>
                <div>
                    <h4 className="font-semibold text-base mb-2">Expected Results (KPIs)</h4>
                    <ul className="list-disc list-inside space-y-1 pl-2 text-gray-700 dark:text-gray-300">
                        {caseData.expectedResults.map((result, i) => <li key={i}>{result}</li>)}
                    </ul>
                </div>
                <div className="space-y-4">
                    <h4 className="font-semibold text-base">Analysis Setup</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <InfoBox label="Simulation Type" value={caseData.analysisSetup.simulationType} />
                        <InfoBox label="Turbulence Model" value={caseData.analysisSetup.turbulenceModel} />
                        <InfoBox label="Time Dependency" value={caseData.analysisSetup.timeDependency} />
                    </div>
                </div>
            </div>
        );
    }
    
    return (
        <div className={`border rounded-lg transition-all duration-300 ${isSelected ? 'border-primary-500 shadow-lg bg-primary-50/50 dark:bg-gray-700/80' : 'border-gray-200 dark:border-gray-700'}`}>
            <h2>
                <button type="button" onClick={onToggle} className={`flex items-center justify-between w-full p-5 font-medium text-left text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/50 ${isOpen ? 'bg-gray-100 dark:bg-gray-700/50' : ''}`} aria-expanded={isOpen}>
                    <div className="flex items-center">
                        <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                                e.stopPropagation();
                                onSelectToggle();
                            }}
                            className="w-5 h-5 text-primary-600 bg-gray-100 border-gray-300 rounded focus:ring-primary-500 dark:focus:ring-primary-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600 mr-4 cursor-pointer"
                        />
                         <span className="flex-1">
                            {caseData.isCustom ? (
                                <span className="italic text-gray-500 dark:text-gray-400">
                                    {caseData.title || 'Custom Analysis'}
                                </span>
                            ) : (
                                <span><span className="font-bold text-primary-600 dark:text-primary-400">Case {index + 1}:</span> {caseData.title}</span>
                            )}
                        </span>
                    </div>
                    <svg className={`w-3 h-3 shrink-0 transform transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 10 6"><path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5 5 1 1 5"/></svg>
                </button>
            </h2>
            <div className={`p-5 border-t ${isSelected ? 'border-primary-500/30' : 'border-gray-200 dark:border-gray-700'} ${isOpen ? '' : 'hidden'}`}>
                {renderContent()}
            </div>
        </div>
    );
};

const DiscoveryModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    cases: SimulationCase[];
    onImport: (selectedIds: string[]) => void;
    isLoading: boolean;
}> = ({ isOpen, onClose, cases, onImport, isLoading }) => {
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    if (!isOpen) return null;

    const handleToggle = (id: string) => {
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) {
            newSet.delete(id);
        } else {
            newSet.add(id);
        }
        setSelectedIds(newSet);
    };

    const handleImport = () => {
        onImport(Array.from(selectedIds));
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-2xl flex flex-col max-h-[90vh]">
                <div className="p-5 border-b dark:border-gray-700">
                    <h3 className="text-xl font-semibold">AI Analysis Discovery</h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        The AI has suggested the following analyses based on your request. Select the ones you'd like to add to your plan.
                    </p>
                </div>
                <div className="p-5 flex-grow overflow-y-auto space-y-3">
                    {isLoading ? (
                        <div className="flex justify-center items-center h-48">
                            <p>Loading suggestions...</p>
                        </div>
                    ) : cases.length === 0 ? (
                        <div className="flex justify-center items-center h-48">
                            <p>No new suggestions found.</p>
                        </div>
                    ) : (
                        cases.map(caseData => (
                            <div key={caseData.id} className="p-4 border rounded-lg flex items-start gap-4 bg-gray-50 dark:bg-gray-900/50">
                                <input
                                    type="checkbox"
                                    checked={selectedIds.has(caseData.id)}
                                    onChange={() => handleToggle(caseData.id)}
                                    className="mt-1 w-5 h-5 text-primary-600 bg-gray-100 border-gray-300 rounded focus:ring-primary-500 dark:focus:ring-primary-600"
                                />
                                <div>
                                    <h4 className="font-semibold text-primary-700 dark:text-primary-300">{caseData.title}</h4>
                                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{caseData.description}</p>
                                </div>
                            </div>
                        ))
                    )}
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-900/50 flex justify-end gap-3 rounded-b-lg">
                    <button onClick={onClose} className="btn-secondary">Cancel</button>
                    <button onClick={handleImport} disabled={selectedIds.size === 0} className="btn-primary">
                        Add {selectedIds.size > 0 ? selectedIds.size : ''} Selected to Plan
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- Main CfdProposal Component ---

export const CfdProposal: React.FC = () => {
    const { session, updateSession, setAiStatus } = useSession();
    const { pumpDesign, geometryResult, cfdProposal, selectedSimulations, selectionConfirmed, performanceCurveData } = session;

    const [isGenerating, setIsGenerating] = useState(false);
    const [openAccordion, setOpenAccordion] = useState<string | null>(null);
    
    // State for Analysis Discovery
    const [aiPrompt, setAiPrompt] = useState('');
    const [isDiscovering, setIsDiscovering] = useState(false);
    const [discoveryModalOpen, setDiscoveryModalOpen] = useState(false);
    const [discoveredCases, setDiscoveredCases] = useState<SimulationCase[]>([]);
    
    // State for Interactive Simulator
    const [simulatedRpm, setSimulatedRpm] = useState<number | null>(null);
    const [simulatedCurveData, setSimulatedCurveData] = useState<PerformanceCurveData | null>(null);

    const { showToast } = useToast();

    useEffect(() => {
        if (geometryResult && performanceCurveData) {
            const initialRpm = geometryResult.performance.operatingRpm;
            setSimulatedRpm(initialRpm);
            setSimulatedCurveData(performanceCurveData);
        } else {
            setSimulatedRpm(null);
            setSimulatedCurveData(null);
        }
    }, [geometryResult, performanceCurveData]);

    const handleRpmChange = (newRpm: number) => {
        if (!geometryResult || !performanceCurveData) return;

        setSimulatedRpm(newRpm);

        const originalRpm = geometryResult.performance.operatingRpm;
        if (originalRpm === 0) return;

        const ratio = newRpm / originalRpm;
        const ratioSq = ratio * ratio;
        const ratioCb = ratio * ratio * ratio;

        const newPoints = performanceCurveData.points.map(p => ({
            flowRate: p.flowRate * ratio,
            head: p.head * ratioSq,
            power: p.power * ratioCb,
        }));

        setSimulatedCurveData({
            points: newPoints,
            notes: `Simulated performance at ${newRpm} RPM. This is based on pump affinity laws and is a theoretical estimation.`,
        });
    };

    const handleToggleAccordion = (id: string) => {
        setOpenAccordion(openAccordion === id ? null : id);
    };
    
    const handleSelectionChange = (newSelection: string[]) => {
        const updates: Partial<DesignSession> = {
            selectedSimulations: newSelection,
        };

        if (selectionConfirmed) {
            updates.selectionConfirmed = false;
            updates.manufacturingComponentFiles = null;
            updates.manufacturingParameters = null;
            showToast('Analysis plan changed. Please re-confirm to unlock manufacturing export.', 'info');
        }

        updateSession(updates);
    };

    const handleSelectToggle = (id: string) => {
        const newSet = new Set(selectedSimulations);
        if (newSet.has(id)) {
            newSet.delete(id);
        } else {
            newSet.add(id);
        }
        handleSelectionChange(Array.from(newSet));
    };

    const handleSelectAll = () => {
        if (!cfdProposal) return;
        const allIds = cfdProposal.simulationCases.map(c => c.id);
        handleSelectionChange(allIds);
    };

    const handleDeselectAll = () => {
        handleSelectionChange([]);
    };

    const handleGenerateProposal = async () => {
        if (!geometryResult || !pumpDesign) return;
        setIsGenerating(true);
        setAiStatus(AIStatus.Processing);
        try {
            const proposal = await geminiService.generateCfdProposal(geometryResult, pumpDesign);
            updateSession({ cfdProposal: proposal });
            if (proposal.simulationCases.length > 0) {
                setOpenAccordion(proposal.simulationCases[0].id);
            }
            setAiStatus(AIStatus.Success);
            showToast('Simulation proposal generated.', 'success');
        } catch (error) {
            console.error("Error generating CFD proposal:", error);
            setAiStatus(AIStatus.Error);
            showToast('Failed to generate proposal.', 'error');
        } finally {
            setIsGenerating(false);
        }
    };
    
    const handleDiscoverAnalyses = async () => {
        if (!aiPrompt.trim()) return;
        setIsDiscovering(true);
        setDiscoveryModalOpen(true);
        setAiStatus(AIStatus.Processing);
        try {
            const newCases = await geminiService.discoverMoreAnalyses(aiPrompt);
            setDiscoveredCases(newCases);
            setAiStatus(AIStatus.Success);
        } catch (error) {
            console.error("Error discovering new analyses:", error);
            setAiStatus(AIStatus.Error);
            showToast('Failed to discover new analyses.', 'error');
            setDiscoveryModalOpen(false); // Close modal on error
        } finally {
            setIsDiscovering(false);
        }
    }

    const handleImportDiscoveredCases = (selectedIds: string[]) => {
        const casesToImport = discoveredCases.filter(c => selectedIds.includes(c.id));
        if (casesToImport.length > 0 && cfdProposal) {
             updateSession(prev => ({
                cfdProposal: {
                    ...prev.cfdProposal!,
                    simulationCases: [...prev.cfdProposal!.simulationCases, ...casesToImport]
                }
            }));
            showToast(`${casesToImport.length} new case(s) added to the plan.`, 'success');
        }
        setDiscoveryModalOpen(false);
        setDiscoveredCases([]);
        setAiPrompt('');
    };


    const handleAddCustomCase = () => {
        if (!cfdProposal) return;
        const newCustomCase: SimulationCase = {
            id: `custom_${Date.now()}`,
            isCustom: true,
            title: '',
            description: '',
            expectedResults: [],
            analysisSetup: { simulationType: 'Custom', turbulenceModel: 'N/A', timeDependency: 'N/A' },
            material: { fluidModel: 'Custom', viscosityModel: 'N/A', details: '' },
            boundaryConditions: [],
            numerics: { relaxationType: 'N/A', solvers: [] },
            resultControls: [],
            meshStrategy: 'To be defined by user.'
        };
         updateSession(prev => ({
            cfdProposal: {
                ...prev.cfdProposal!,
                simulationCases: [...prev.cfdProposal!.simulationCases, newCustomCase]
            }
        }));
        setOpenAccordion(newCustomCase.id);
        showToast('Added a new custom analysis case.', 'info');
    }

    const handleUpdateCase = (id: string, field: keyof SimulationCase, value: string) => {
        if (!cfdProposal) return;
        const updatedCases = cfdProposal.simulationCases.map(c => {
            if (c.id === id) {
                if (field === 'expectedResults') {
                    return { ...c, [field]: value.split('\n') };
                }
                return { ...c, [field]: value };
            }
            return c;
        });
        updateSession({ cfdProposal: { ...cfdProposal, simulationCases: updatedCases } });
    }

    const handleConfirm = () => {
        if (selectedSimulations.length === 0) {
            showToast('Please select at least one analysis to form a plan.', 'error');
            return;
        }
        updateSession({ selectionConfirmed: true });
        showToast('Analysis plan confirmed! Manufacturing export is now unlocked.', 'success');
    };
    
    const originalRpm = geometryResult?.performance.operatingRpm ?? 0;
    const ratio = (simulatedRpm ?? 0) / (originalRpm > 0 ? originalRpm : 1);
    const simulatedDutyPoint = {
        flowRate: pumpDesign.flowRate * ratio,
        head: geometryResult?.performance.calculatedHead ? geometryResult.performance.calculatedHead * ratio * ratio : 0,
    };
    const simulatedPower = geometryResult?.performance.powerRequirement ? geometryResult.performance.powerRequirement * ratio * ratio * ratio : 0;


    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            <DiscoveryModal 
                isOpen={discoveryModalOpen}
                onClose={() => setDiscoveryModalOpen(false)}
                cases={discoveredCases}
                onImport={handleImportDiscoveredCases}
                isLoading={isDiscovering}
            />

            {/* Main Content Area (Analysis Plan) */}
            <div className="lg:col-span-2 space-y-8">
                <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                    {!cfdProposal ? (
                        <div className="text-center py-16">
                            <h2 className="text-2xl font-bold mb-2">Simulation & Analysis Workshop</h2>
                            <p className="mb-6 max-w-2xl mx-auto text-gray-600 dark:text-gray-400">Generate a detailed proposal for performance and structural simulations. The AI will suggest relevant CFD (fluid) and FEM (structural) analysis cases based on your design.</p>
                            <button onClick={handleGenerateProposal} disabled={isGenerating} className="btn-primary text-lg">
                                {isGenerating ? 'Generating Proposal...' : 'Generate Simulation Proposal with AI'}
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-2xl font-bold text-primary-700 dark:text-primary-300">Analysis Plan</h3>
                                <p className="text-gray-700 dark:text-gray-300 mt-1">{cfdProposal.overallObjective}</p>
                            </div>
                            <div className="space-y-2">
                                {cfdProposal.simulationCases.map((caseData, index) => (
                                    <AccordionItem 
                                        key={caseData.id}
                                        index={index}
                                        caseData={caseData}
                                        isOpen={openAccordion === caseData.id}
                                        onToggle={() => handleToggleAccordion(caseData.id)}
                                        isSelected={selectedSimulations.includes(caseData.id)}
                                        onSelectToggle={() => handleSelectToggle(caseData.id)}
                                        onUpdateCase={handleUpdateCase}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </div>
                {/* Interactive Simulator */}
                {cfdProposal && simulatedCurveData && simulatedRpm !== null && geometryResult && (
                    <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                        <h3 className="text-2xl font-bold text-primary-700 dark:text-primary-300 mb-2">Interactive Performance Simulator</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">Adjust the operating RPM to see how performance is affected in real-time, based on pump affinity laws.</p>
                        <div className="mb-6 p-4 border dark:border-gray-700 rounded-lg">
                             <Slider
                                label="Operating Speed"
                                unit="RPM"
                                value={simulatedRpm}
                                min={Math.round(geometryResult.performance.operatingRpm * 0.5)}
                                max={pumpDesign.maxRpm}
                                step={5}
                                onChange={handleRpmChange}
                            />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                            <ReadOnlyDisplay label="Simulated Flow" value={simulatedDutyPoint.flowRate.toFixed(1)} unit="m³/h" />
                            <ReadOnlyDisplay label="Simulated Head" value={simulatedDutyPoint.head.toFixed(1)} unit="m" />
                            <ReadOnlyDisplay label="Simulated Power" value={simulatedPower.toFixed(1)} unit="kW" />
                        </div>
                        <PerformanceChart
                            data={simulatedCurveData}
                            designPoint={simulatedDutyPoint}
                        />
                    </div>
                )}
            </div>

            {/* Sidebar (Toolbox & Actions) */}
            <div className="lg:col-span-1">
                <div className="sticky top-24 space-y-6">
                    {cfdProposal && (
                        <>
                            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                                <h3 className="text-lg font-semibold mb-4 border-b pb-2 dark:border-gray-700">Analysis Toolbox</h3>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Discover more AI suggestions</label>
                                        <div className="flex gap-2">
                                            <input 
                                                type="text" 
                                                value={aiPrompt}
                                                onChange={e => setAiPrompt(e.target.value)}
                                                placeholder="e.g., 'Analyze erosion'"
                                                className="w-full p-2 rounded bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600"
                                            />
                                            <button onClick={handleDiscoverAnalyses} disabled={isDiscovering || !aiPrompt.trim()} className="btn-secondary flex-shrink-0">
                                                {isDiscovering ? '...' : 'Explore'}
                                            </button>
                                        </div>
                                    </div>
                                    <div className="flex items-center">
                                        <span className="flex-grow h-px bg-gray-300 dark:bg-gray-600"></span>
                                        <span className="mx-4 text-sm text-gray-500">OR</span>
                                        <span className="flex-grow h-px bg-gray-300 dark:bg-gray-600"></span>
                                    </div>
                                    <button onClick={handleAddCustomCase} className="btn-secondary w-full">
                                        + Add Custom Analysis Case
                                    </button>
                                </div>
                            </div>
                            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                                <h3 className="text-lg font-semibold mb-4 border-b pb-2 dark:border-gray-700">Confirm Plan</h3>
                                <div className="space-y-4">
                                    <div className="flex flex-wrap gap-2">
                                        <button onClick={handleSelectAll} className="btn-secondary text-sm flex-grow">Select All</button>
                                        <button onClick={handleDeselectAll} className="btn-secondary text-sm flex-grow">Deselect All</button>
                                    </div>
                                    <button
                                        onClick={handleConfirm}
                                        disabled={selectedSimulations.length === 0}
                                        className={`${selectionConfirmed ? 'btn-secondary' : 'btn-primary'} w-full`}
                                    >
                                        {selectionConfirmed 
                                            ? `✔ Plan Confirmed (${selectedSimulations.length})` 
                                            : `Confirm ${selectedSimulations.length} Selected ${selectedSimulations.length === 1 ? 'Analysis' : 'Analyses'}`
                                        }
                                    </button>
                                </div>
                                 {selectionConfirmed && (
                                     <p className="mt-3 text-center text-xs text-green-600 dark:text-green-400">
                                        Plan confirmed. You can modify your choices, but changes will require re-confirmation.
                                     </p>
                                   )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};