import React, { useState, useCallback, useEffect } from 'react';
import { AIStatus, FeasibilityStatus, PumpDesign, MaterialOption, GeometryResult, CloggingRiskLevel, CfdProposalData, CadFile, ManufacturingParameters, SimulationCase } from '../types';
import { geminiService } from '../services/geminiService';
import { GEOMETRY_TYPES, INITIAL_FEASIBILITY_RESULT } from '../constants';
import { ResultsCard } from './ResultsCard';
import { useToast } from '../contexts/ToastContext';
import { useSession } from '../contexts/SessionContext';
import { generatePdfSummary } from '../utils/pdfGenerator';
import { PerformanceChart } from './PerformanceChart';
import { CfdProposal } from './CfdProposal';
import { CadGeneration } from './CadGeneration';
import { Tabs, Tab } from './Tabs';
import { Modal } from './Modal';

// --- Helper Components (moved outside for performance) ---

const GeminiIcon: React.FC<{ className?: string }> = ({ className = "h-5 w-5" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className={className}>
        <path fillRule="evenodd" d="M10.868 2.884c.321-.772 1.415-.772 1.736 0l1.681 4.048 4.448.648c.849.123 1.186 1.163.572 1.758l-3.218 3.138.76 4.43c.145.848-.744 1.492-1.494 1.098L10 15.547l-3.97 2.087c-.75.394-1.639-.25-1.494-1.098l.76-4.43-3.218-3.138c-.614-.595-.277-1.635.572-1.758l4.448-.648 1.681-4.048z" clipRule="evenodd" />
    </svg>
);

const SpinnerIcon: React.FC<{ className?: string }> = ({ className = "h-5 w-5" }) => (
    <svg className={`animate-spin ${className}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
);

const commonInputClasses = "bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white dark:focus:ring-primary-500 dark:focus:border-primary-500 disabled:cursor-not-allowed disabled:bg-gray-200 dark:disabled:bg-gray-800";

const InputGroup: React.FC<{label: string; children: React.ReactNode; unit?: string}> = ({label, children, unit}) => (
    <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{label} {unit && <span className="text-gray-500">({unit})</span>}</label>
        {children}
    </div>
);

const ReadOnlyDisplay: React.FC<{ label: string; value: string; unit: string; tooltip: string }> = ({ label, value, unit, tooltip }) => (
    <div className="relative group">
        <InputGroup label={label} unit={unit}>
            <div className="w-full p-2.5 text-center font-semibold bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-300 dark:border-gray-600">
                {value}
            </div>
        </InputGroup>
        <div className="absolute top-0 right-0 -mt-1 -mr-1">
            <div className="p-1 cursor-pointer text-gray-400 dark:text-gray-500">
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" /></svg>
            </div>
        </div>
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 p-3 text-sm text-white bg-gray-800 rounded-md shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10 pointer-events-none">
            {tooltip}
        </div>
    </div>
);


const SliderWithInput: React.FC<{
    label: string;
    unit: string;
    value: number;
    min: number;
    max: number;
    step: number;
    onChange: (value: number) => void;
    disabled?: boolean;
}> = ({ label, unit, value, min, max, step, onChange, disabled }) => {
    const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        onChange(Number(e.target.value));
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const numValue = Number(e.target.value);
        if (!isNaN(numValue)) {
            onChange(Math.max(min, Math.min(max, numValue)));
        }
    };
    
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
                    onChange={handleSliderChange}
                    disabled={disabled}
                    className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-600 disabled:cursor-not-allowed"
                />
                <input
                    type="number"
                    value={value}
                    min={min}
                    max={max}
                    step={step}
                    onChange={handleInputChange}
                    disabled={disabled}
                    className={`${commonInputClasses} w-24 text-center`}
                />
            </div>
        </div>
    );
};


const CloggingRiskIndicator: React.FC<{ risk: { level: CloggingRiskLevel, rationale: string } }> = ({ risk }) => {
    const riskStyles: { [key in CloggingRiskLevel]: { color: string, text: string } } = {
        [CloggingRiskLevel.Low]: { color: 'text-green-600 dark:text-green-400', text: 'Low' },
        [CloggingRiskLevel.Medium]: { color: 'text-yellow-600 dark:text-yellow-400', text: 'Medium' },
        [CloggingRiskLevel.High]: { color: 'text-red-600 dark:text-red-400', text: 'High' },
    };

    return (
        <div className="relative group">
            <span className={`font-bold ${riskStyles[risk.level].color}`}>{riskStyles[risk.level].text}</span>
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 p-3 text-sm text-white bg-gray-800 rounded-md shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10 pointer-events-none">
                {risk.rationale}
            </div>
        </div>
    );
};

const GeometryResultDisplay: React.FC<{ result: GeometryResult }> = ({ result }) => {
    const renderSection = (title: string, data: { [key: string]: string | number | React.ReactNode }) => (
        <div>
            <h4 className="font-semibold text-md mb-2 text-primary-600 dark:text-primary-400">{title}</h4>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {Object.entries(data).map(([key, value]) => (
                    <React.Fragment key={key}>
                        <div className="text-gray-600 dark:text-gray-400">{key}</div>
                        <div className="font-semibold text-right">{value}</div>
                    </React.Fragment>
                ))}
            </div>
        </div>
    );

    const physicalData = {
        'Rotor Major Dia. (m)': result.physical.rotorMajorDiameter,
        'Stator Minor Dia. (m)': result.physical.statorMinorDiameter,
        'Length (m)': result.physical.length,
        'Weight (kg)': result.physical.weight,
    };
    
    const performanceData = {
        'Power Req. (kW)': result.performance.powerRequirement,
        'Hydraulic Power (kW)': result.performance.hydraulicPower,
        'Calculated Head (m)': result.performance.calculatedHead,
        'Operating RPM': result.performance.operatingRpm,
        'Efficiency (%)': result.performance.efficiency,
        'Max Particle Size (mm)': result.performance.maxPassableParticleSizeMm,
        'Clogging Risk': <CloggingRiskIndicator risk={result.performance.cloggingRisk} />,
    };

    return (
        <div className="space-y-4">
            {renderSection('Physical', physicalData)}
            {renderSection('Performance', performanceData)}
        </div>
    );
};

// --- Main Configurator Component ---

export const Configurator: React.FC = () => {
    const { session, updateSession, setAiStatus } = useSession();
    const { pumpDesign, feasibilityResult, geometryResult, designState, designName, designNotes, designVersion, cfdProposal, selectedSimulations, simulationFiles, conceptualComponentFiles, manufacturingComponentFiles, manufacturingParameters } = session;

    const [fluidVariants, setFluidVariants] = useState<string[]>([]);
    const [materialRecommendations, setMaterialRecommendations] = useState<{stator: MaterialOption[], rotor: MaterialOption[]}>({stator: [], rotor: []});
    const [isFluidDefined, setIsFluidDefined] = useState(false);
    const [areMaterialsPopulated, setAreMaterialsPopulated] = useState(false);
    
    // Local loading states for buttons
    const [localAiStatus, setLocalAiStatus] = useState<{[key:string]: boolean}>({});

    // Modal State
    const [modalState, setModalState] = useState<{isOpen: boolean, title: string, content: React.ReactNode, size: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | '7xl'}>({isOpen: false, title: '', content: null, size: 'md'});

    const { showToast } = useToast();

    const [activeTab, setActiveTab] = useState('results'); // State for active tab
    
    useEffect(() => {
        if(session.pumpDesign.fluidVariant) {
            setIsFluidDefined(true);
        } else {
            setIsFluidDefined(false);
        }
        
        if(session.pumpDesign.statorMaterial && session.pumpDesign.rotorMaterial) {
            setAreMaterialsPopulated(true);
        } else {
            setAreMaterialsPopulated(false);
        }
    }, [session.pumpDesign.fluidVariant, session.pumpDesign.statorMaterial, session.pumpDesign.rotorMaterial]);


    const handleInputChange = (field: keyof PumpDesign, value: string | number) => {
        updateSession(prev => ({ pumpDesign: { ...prev.pumpDesign, [field]: value } }));
    };

    const handleGetFluidVariants = useCallback(async () => {
        if (!pumpDesign.baseFluid) {
            showToast('Please enter a base fluid type first.', 'error');
            return;
        }
        setLocalAiStatus(prev => ({...prev, fluidVariants: true}));
        setAiStatus(AIStatus.Processing);
        try {
            const variants = await geminiService.getFluidVariants(pumpDesign.baseFluid);
            setFluidVariants(variants);
            if (variants.length > 0) {
                await handleFluidVariantChange(variants[0]); // Auto-select and fetch properties for the first variant
            } else {
                handleInputChange('fluidVariant', '');
                showToast('No variants found for this fluid type.', 'info');
            }
            setAiStatus(AIStatus.Success);
        } catch (error) {
            console.error("Error fetching fluid variants:", error);
            setAiStatus(AIStatus.Error);
            showToast('Failed to fetch fluid variants.', 'error');
        } finally {
            setLocalAiStatus(prev => ({...prev, fluidVariants: false}));
        }
    }, [pumpDesign.baseFluid, setAiStatus, showToast, updateSession]);

    const handleFluidVariantChange = useCallback(async (variant: string) => {
        // Reset all downstream steps immediately
        setAreMaterialsPopulated(false);
        setMaterialRecommendations({stator: [], rotor: []});
        updateSession(prev => ({
            pumpDesign: {
                ...prev.pumpDesign,
                fluidVariant: variant,
                statorMaterial: '',
                rotorMaterial: '',
            },
            feasibilityResult: INITIAL_FEASIBILITY_RESULT,
            geometryResult: null,
            performanceCurveData: null,
        }));

        if (!variant) {
            setIsFluidDefined(false);
            return;
        };

        setLocalAiStatus(prev => ({...prev, fluidAndMaterialProps: true}));
        setAiStatus(AIStatus.Processing);

        try {
            // Create a temporary design object with the new variant to pass to the material service
            const tempDesignForMaterials = { ...session.pumpDesign, fluidVariant: variant };

            // Run API calls in parallel
            const [fluidProps, materialRecs] = await Promise.all([
                geminiService.getFluidProperties(variant),
                geminiService.getMaterialRecommendations(tempDesignForMaterials)
            ]);
            
            // Update session with all new data
            updateSession(prev => ({
                pumpDesign: {
                    ...prev.pumpDesign,
                    viscosity: fluidProps.viscosity.default,
                    specificGravity: fluidProps.specificGravity.default,
                    statorMaterial: materialRecs.defaultStator,
                    rotorMaterial: materialRecs.defaultRotor,
                }
            }));

            setMaterialRecommendations({ stator: materialRecs.statorOptions, rotor: materialRecs.rotorOptions });
            setIsFluidDefined(true);
            setAreMaterialsPopulated(true);

            setAiStatus(AIStatus.Success);
            showToast(`Properties and materials loaded for ${variant}.`, 'success');

        } catch (error) {
            console.error("Error fetching fluid properties or materials:", error);
            setAiStatus(AIStatus.Error);
            showToast('Failed to fetch fluid data. Please try again.', 'error');
            setIsFluidDefined(false);
            setAreMaterialsPopulated(false);
        } finally {
            setLocalAiStatus(prev => ({...prev, fluidAndMaterialProps: false}));
        }
    }, [updateSession, setAiStatus, showToast, session.pumpDesign]);

    const handleCheckFeasibility = useCallback(async () => {
        setLocalAiStatus(prev => ({...prev, feasibility: true}));
        setAiStatus(AIStatus.Processing);
        try {
            const result = await geminiService.checkDesignFeasibility(pumpDesign);
            
            const statusText = result.status.toLowerCase();
            if (statusText.includes('not')) {
                result.status = FeasibilityStatus.NotFeasible;
            } else if (statusText.includes('challenging')) {
                result.status = FeasibilityStatus.Challenging;
            } else if (statusText.includes('feasible')) {
                result.status = FeasibilityStatus.Feasible;
            } else {
                result.status = FeasibilityStatus.NotChecked;
            }

            updateSession({ feasibilityResult: result, geometryResult: null, performanceCurveData: null });
            setAiStatus(AIStatus.Success);
            showToast(`Feasibility check complete: ${result.status}`, 'success');
        } catch (error) {
            console.error("Error checking feasibility:", error);
            setAiStatus(AIStatus.Error);
            showToast('Failed to check feasibility.', 'error');
        } finally {
            setLocalAiStatus(prev => ({...prev, feasibility: false}));
        }
    }, [pumpDesign, setAiStatus, showToast, updateSession]);

    const handleCalculateGeometry = useCallback(async () => {
        setLocalAiStatus(prev => ({...prev, geometry: true}));
        setAiStatus(AIStatus.Processing);
        try {
            // Step 1: Calculate the core geometry
            const geometry = await geminiService.calculateGeometry(pumpDesign);

            // Step 2: Immediately generate performance curves based on the new geometry
            const curves = await geminiService.generatePerformanceCurves(pumpDesign, geometry);

            // Step 3: Check for design name and suggest one if empty
            const sessionUpdates: any = {
                geometryResult: geometry,
                performanceCurveData: curves,
            };

            if (!designName.trim()) {
                const geometryInfo = GEOMETRY_TYPES.find(g => g.value === pumpDesign.geometryType);
                const priority = geometryInfo ? geometryInfo.priority : pumpDesign.geometryType;
                const newName = `${pumpDesign.fluidVariant} ${priority} - ${pumpDesign.flowRate}m³/h @ ${pumpDesign.differentialPressure}bar`;
                sessionUpdates.designName = newName;
                showToast(`AI suggested a name for your design.`, 'info');
            }
            
            updateSession(sessionUpdates);

            setAiStatus(AIStatus.Success);
            showToast('Pump geometry and performance curves calculated.', 'success');
        } catch (error) {
            console.error("Error calculating geometry:", error);
            setAiStatus(AIStatus.Error);
            showToast('Failed to calculate geometry.', 'error');
        } finally {
            setLocalAiStatus(prev => ({...prev, geometry: false}));
        }
    }, [pumpDesign, designName, setAiStatus, showToast, updateSession]);

    const handleFinalizeDesign = () => {
        if (!designName.trim()) {
            showToast('Please provide a Design Name before finalizing.', 'error');
            return;
        }
        updateSession({ designState: 'Validated' });
        showToast('Design finalized and locked.', 'success');
    };

    const handleReviseDesign = () => {
        updateSession(prev => ({
            designState: 'Draft',
            designVersion: prev.designVersion + 1,
            feasibilityResult: { status: FeasibilityStatus.NotChecked, rationale: 'Revised design. Please re-check feasibility.' },
            geometryResult: null,
            performanceCurveData: null,
        }));
        showToast(`Created Revision v${designVersion + 1}. You can now edit the design.`, 'info');
    };
    
    const handlePreparePdf = async () => {
        if (!session.geometryResult) {
            showToast('Cannot generate PDF without a calculated geometry.', 'error');
            return;
        }
    
        setLocalAiStatus(prev => ({ ...prev, pdf: true }));
        showToast('Preparing PDF summary...', 'info');
    
        try {
            let chartImageDataUrl: string | undefined = undefined;
            
            const svgElement = document.getElementById('performance-curve-chart') as unknown as SVGSVGElement | null;
            if (svgElement && session.performanceCurveData) {
                const svgXml = new XMLSerializer().serializeToString(svgElement);
                const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgXml)}`;
                
                const image = new Image();
                
                await new Promise<void>((resolve, reject) => {
                    image.onload = () => resolve();
                    image.onerror = (err) => reject(err);
                    image.src = svgDataUrl;
                });
    
                const canvas = document.createElement('canvas');
                const svgViewBox = svgElement.viewBox.baseVal;
                canvas.width = svgViewBox.width;
                canvas.height = svgViewBox.height;
    
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    ctx.fillStyle = 'white';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(image, 0, 0);
                    chartImageDataUrl = canvas.toDataURL('image/png');
                }
            }
            
            const { doc, fileName } = generatePdfSummary(session, chartImageDataUrl);
            
            const PdfContent = () => (
                <div className="space-y-4">
                    <p>Your PDF summary is ready.</p>
                    <button onClick={() => doc.output('dataurlnewwindow')} className="btn-primary w-full">View in Browser</button>
                    <button onClick={() => doc.save(fileName)} className="btn-secondary w-full">Download PDF</button>
                </div>
            );

            setModalState({
                isOpen: true,
                title: 'Export PDF Summary',
                content: <PdfContent />,
                size: 'md'
            });

        } catch (error) {
            console.error("PDF Generation Error: ", error);
            showToast('Failed to generate PDF.', 'error');
        } finally {
            setLocalAiStatus(prev => ({ ...prev, pdf: false }));
        }
    };
    
    const handleDiscoverMoreAnalyses = useCallback(async (prompt: string) => {
        setLocalAiStatus(prev => ({ ...prev, discoverAnalyses: true }));
        setAiStatus(AIStatus.Processing);
        try {
            const newCases = await geminiService.discoverMoreAnalyses(prompt);
            updateSession(prev => ({ selectedSimulations: [...prev.selectedSimulations, ...newCases] }));
            setAiStatus(AIStatus.Success);
            showToast('More analyses discovered.', 'success');
        } catch (error) {
            console.error("Error discovering more analyses:", error);
            setAiStatus(AIStatus.Error);
            showToast('Failed to discover more analyses.', 'error');
        } finally {
            setLocalAiStatus(prev => ({ ...prev, discoverAnalyses: false }));
        }
    }, [setAiStatus, showToast, updateSession]);

    const handleGenerateCfdProposal = useCallback(async () => {
        if (!geometryResult) {
            showToast('Please calculate pump geometry first.', 'error');
            return;
        }
        setLocalAiStatus(prev => ({ ...prev, cfdProposal: true }));
        setAiStatus(AIStatus.Processing);
        try {
            const proposal = await geminiService.generateCfdProposal(geometryResult, pumpDesign);
            updateSession({ cfdProposal: proposal });
            setModalState({
                isOpen: true,
                title: 'CFD Proposal',
                content: <CfdProposal proposal={proposal} onDiscoverMoreAnalyses={handleDiscoverMoreAnalyses} />,
                size: '4xl'
            });
            setAiStatus(AIStatus.Success);
            showToast('CFD Proposal generated.', 'success');
        } catch (error) {
            console.error("Error generating CFD proposal:", error);
            setAiStatus(AIStatus.Error);
            showToast('Failed to generate CFD proposal.', 'error');
        } finally {
            setLocalAiStatus(prev => ({ ...prev, cfdProposal: false }));
        }
    }, [geometryResult, pumpDesign, setAiStatus, showToast, updateSession, handleDiscoverMoreAnalyses]);

    const handleGenerateSimulationGeometry = useCallback(async (includeExtensions: boolean, generateRotated: boolean, rotationSteps: number) => {
        if (!selectedSimulations || selectedSimulations.length === 0) {
            showToast('Please select simulations first.', 'error');
            return;
        }
        setLocalAiStatus(prev => ({ ...prev, simulationGeometry: true }));
        setAiStatus(AIStatus.Processing);
        try {
            const files = await geminiService.generateSimulationGeometry(selectedSimulations.map(s => s.title), includeExtensions, generateRotated, rotationSteps);
            updateSession({ simulationFiles: files });
            setModalState({
                isOpen: true,
                title: 'Simulation Geometry Files',
                content: <CadGeneration files={files} />,
                size: 'xl'
            });
            setAiStatus(AIStatus.Success);
            showToast('Simulation geometry generated.', 'success');
        } catch (error) {
            console.error("Error generating simulation geometry:", error);
            setAiStatus(AIStatus.Error);
            showToast('Failed to generate simulation geometry.', 'error');
        } finally {
            setLocalAiStatus(prev => ({ ...prev, simulationGeometry: false }));
        }
    }, [selectedSimulations, setAiStatus, showToast, updateSession]);

    const handleGenerateComponentGeometry = useCallback(async (isManufacturing: boolean) => {
        if (!geometryResult) {
            showToast('Please calculate pump geometry first.', 'error');
            return;
        }
        setLocalAiStatus(prev => ({ ...prev, componentGeometry: true }));
        setAiStatus(AIStatus.Processing);
        try {
            const { files, parameters } = await geminiService.generateComponentGeometry(pumpDesign, isManufacturing);
            if (isManufacturing) {
                updateSession({ manufacturingComponentFiles: files, manufacturingParameters: parameters });
            } else {
                updateSession({ conceptualComponentFiles: files });
            }
            setModalState({
                isOpen: true,
                title: isManufacturing ? 'Manufacturing CAD Files' : 'Conceptual CAD Files',
                content: <CadGeneration files={files} manufacturingParameters={isManufacturing ? parameters : undefined} />,
                size: 'xl'
            });
            setAiStatus(AIStatus.Success);
            showToast('Component geometry generated.', 'success');
        } catch (error) {
            console.error("Error generating component geometry:", error);
            setAiStatus(AIStatus.Error);
            showToast('Failed to generate component geometry.', 'error');
        } finally {
            setLocalAiStatus(prev => ({ ...prev, componentGeometry: false }));
        }
    }, [geometryResult, pumpDesign, setAiStatus, showToast, updateSession]);

    const isLocked = designState === 'Validated';
    const canCalculateGeometry = feasibilityResult.status === FeasibilityStatus.Feasible && !isLocked;
    
    const selectedGeometryType = GEOMETRY_TYPES.find(g => g.value === pumpDesign.geometryType);
    
    const calculatedHead = ((pumpDesign.differentialPressure * 100000) / (pumpDesign.specificGravity * 997 * 9.81)).toFixed(1);

    const selectedStatorRationale = materialRecommendations.stator.find(opt => opt.value === pumpDesign.statorMaterial)?.rationale;
    const selectedRotorRationale = materialRecommendations.rotor.find(opt => opt.value === pumpDesign.rotorMaterial)?.rationale;

    const tabs: Tab[] = [
        { id: 'results', label: 'Results & Analysis' },
        { id: 'simulation', label: 'Simulation & Export' },
    ];

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            <Modal
                isOpen={modalState.isOpen}
                onClose={() => setModalState(prev => ({...prev, isOpen: false}))}
                title={modalState.title}
                size={modalState.size}
            >
                {modalState.content}
            </Modal>

            {/* --- Main Configuration Panel --- */}
            <div className="lg:col-span-2 space-y-6">
                 {/* --- Step 1: Fluid --- */}
                <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                    <h3 className="text-xl font-bold mb-4 border-b pb-2 dark:border-gray-700">Step 1: Define Pumping Fluid</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                            <InputGroup label="Base Fluid Type">
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={pumpDesign.baseFluid}
                                        onChange={(e) => handleInputChange('baseFluid', e.target.value)}
                                        placeholder="e.g., 'Drilling Mud' or 'Polymer'"
                                        className={`${commonInputClasses} pr-10`}
                                        disabled={isLocked}
                                    />
                                    <button
                                        onClick={handleGetFluidVariants}
                                        disabled={isLocked || localAiStatus.fluidVariants}
                                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-500 hover:text-primary-500 disabled:text-gray-400"
                                        aria-label="Search for fluid variants with AI"
                                    >
                                        {localAiStatus.fluidVariants ? <SpinnerIcon /> : <GeminiIcon />}
                                    </button>
                                </div>
                            </InputGroup>
                            <InputGroup label="Fluid Variant">
                                <select
                                    value={pumpDesign.fluidVariant}
                                    onChange={(e) => handleFluidVariantChange(e.target.value)}
                                    className={commonInputClasses}
                                    disabled={isLocked || fluidVariants.length === 0}
                                >
                                    <option value="">{localAiStatus.fluidAndMaterialProps ? 'Loading...' : (fluidVariants.length > 0 ? 'Select a variant...' : '← Search for a base fluid')}</option>
                                    {fluidVariants.map(v => <option key={v} value={v}>{v}</option>)}
                                </select>
                            </InputGroup>
                        </div>

                        <SliderWithInput label="Viscosity" unit="cP" value={pumpDesign.viscosity} min={1} max={10000} step={50} onChange={v => handleInputChange('viscosity', v)} disabled={isLocked} />
                        <SliderWithInput label="Specific Gravity" unit="-" value={pumpDesign.specificGravity} min={0.5} max={3} step={0.1} onChange={v => handleInputChange('specificGravity', v)} disabled={isLocked} />
                        <InputGroup label="Temperature" unit="°C">
                            <input type="number" value={pumpDesign.temperature} onChange={e => handleInputChange('temperature', Number(e.target.value))} className={commonInputClasses} disabled={isLocked}/>
                        </InputGroup>
                        <div></div>
                        <SliderWithInput label="Max Particle Size" unit="mm" value={pumpDesign.maxParticleSizeMm} min={0} max={20} step={1} onChange={v => handleInputChange('maxParticleSizeMm', v)} disabled={isLocked} />
                        <SliderWithInput label="Solids Concentration" unit="% vol" value={pumpDesign.solidsConcentrationPercent} min={0} max={70} step={5} onChange={v => handleInputChange('solidsConcentrationPercent', v)} disabled={isLocked} />

                    </div>
                </div>

                {!isFluidDefined && !isLocked && (
                    <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/30 rounded-lg">
                        <p className="font-semibold text-blue-800 dark:text-blue-200">Please define the fluid to continue configuration.</p>
                    </div>
                )}
                
                {/* --- Step 2: Pump Construction --- */}
                 <fieldset disabled={!isFluidDefined || isLocked}>
                    <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                        <h3 className="text-xl font-bold mb-4 border-b pb-2 dark:border-gray-700">Step 2: Define Pump Construction</h3>
                        
                        <div>
                            <h4 className="text-lg font-semibold mb-2">Material Selection</h4>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">Materials are automatically recommended based on the selected fluid. You can override the defaults below.</p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <InputGroup label="Stator Material">
                                        <select value={pumpDesign.statorMaterial} onChange={e => handleInputChange('statorMaterial', e.target.value)} className={commonInputClasses} disabled={isLocked || materialRecommendations.stator.length === 0}>
                                            <option value="">{localAiStatus.fluidAndMaterialProps ? 'Loading...' : 'Select stator...'}</option>
                                            {materialRecommendations.stator.map(opt => <option key={opt.value} value={opt.value}>{opt.value}</option>)}
                                        </select>
                                    </InputGroup>
                                    {selectedStatorRationale && (
                                        <div className="p-2 text-xs bg-gray-50 dark:bg-gray-700/50 rounded-md border dark:border-gray-600">
                                            <span className="font-semibold text-primary-600 dark:text-primary-400">AI Rationale:</span> {selectedStatorRationale}
                                        </div>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <InputGroup label="Rotor Material">
                                        <select value={pumpDesign.rotorMaterial} onChange={e => handleInputChange('rotorMaterial', e.target.value)} className={commonInputClasses} disabled={isLocked || materialRecommendations.rotor.length === 0}>
                                            <option value="">{localAiStatus.fluidAndMaterialProps ? 'Loading...' : 'Select rotor...'}</option>
                                            {materialRecommendations.rotor.map(opt => <option key={opt.value} value={opt.value}>{opt.value}</option>)}
                                        </select>
                                    </InputGroup>
                                     {selectedRotorRationale && (
                                        <div className="p-2 text-xs bg-gray-50 dark:bg-gray-700/50 rounded-md border dark:border-gray-600">
                                            <span className="font-semibold text-primary-600 dark:text-primary-400">AI Rationale:</span> {selectedRotorRationale}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                        
                        <fieldset disabled={!areMaterialsPopulated || isLocked}>
                            <div className="mt-6 pt-6 border-t dark:border-gray-700">
                                <h4 className="text-lg font-semibold mb-4">Design Priority & Physical Constraints</h4>
                                <div className="space-y-4">
                                    <div className="space-y-2">
                                        <InputGroup label="Design Priority">
                                            <select value={pumpDesign.geometryType} onChange={(e) => handleInputChange('geometryType', e.target.value)} className={commonInputClasses} disabled={isLocked}>
                                                {GEOMETRY_TYPES.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
                                            </select>
                                        </InputGroup>
                                        {selectedGeometryType?.description && (
                                            <div className="p-3 text-sm bg-blue-50 dark:bg-blue-900/30 rounded-lg text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800">
                                                <span className="font-semibold">Priority:</span> {selectedGeometryType.description}
                                            </div>
                                        )}
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <SliderWithInput label="Max Length" unit="m" value={pumpDesign.maxLength} min={1} max={15} step={0.5} onChange={v => handleInputChange('maxLength', v)} disabled={isLocked} />
                                        <SliderWithInput label="Max Outer Diameter" unit="m" value={pumpDesign.maxOuterDiameter} min={0.1} max={1} step={0.05} onChange={v => handleInputChange('maxOuterDiameter', v)} disabled={isLocked} />
                                        <SliderWithInput label="Max RPM" unit="rpm" value={pumpDesign.maxRpm} min={50} max={600} step={10} onChange={v => handleInputChange('maxRpm', v)} disabled={isLocked} />
                                    </div>
                                </div>
                            </div>
                        </fieldset>
                    </div>
                </fieldset>

                {/* --- Step 3: Performance Targets --- */}
                <fieldset disabled={!areMaterialsPopulated || isLocked}>
                    <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                        <h3 className="text-xl font-bold mb-4 border-b pb-2 dark:border-gray-700">Step 3: Define Performance Targets</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">Specify the desired output for the pump under the defined conditions.</p>
                         <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
                            <SliderWithInput
                                label="Flow Rate"
                                unit="m³/h"
                                value={pumpDesign.flowRate}
                                min={10}
                                max={500}
                                step={10}
                                onChange={v => handleInputChange('flowRate', v)}
                                disabled={isLocked}
                            />
                            <SliderWithInput
                                label="Differential Pressure"
                                unit="bar"
                                value={pumpDesign.differentialPressure}
                                min={5}
                                max={100}
                                step={5}
                                onChange={v => handleInputChange('differentialPressure', v)}
                                disabled={isLocked}
                            />
                            <ReadOnlyDisplay
                                label="Equivalent Head"
                                unit="m"
                                value={calculatedHead}
                                tooltip="This is the calculated lifting height based on the differential pressure and the fluid's specific gravity. Formula: Head = (Pressure [Pa]) / (Density [kg/m³] * g)"
                            />
                        </div>
                    </div>
                </fieldset>
            </div>
            
            {/* --- Sidebar Workflow Panel --- */}
             <div className="lg:col-span-1">
                <div className="sticky top-24 space-y-6">
                    <Tabs tabs={tabs} activeTab={activeTab} setActiveTab={setActiveTab} />
                    {activeTab === 'results' && (
                        <div className="space-y-6">
                            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                                <h3 className="text-lg font-semibold mb-4 border-b pb-2 dark:border-gray-700">Design Feasibility</h3>
                                <button onClick={handleCheckFeasibility} disabled={isLocked || localAiStatus.feasibility || !areMaterialsPopulated} className="btn-primary w-full mb-4">
                                    {localAiStatus.feasibility ? 'Checking...' : 'Check Feasibility with AI'}
                                </button>
                                <ResultsCard title="AI Assessment" status={feasibilityResult.status}>
                                    <p>{feasibilityResult.rationale}</p>
                                </ResultsCard>
                            </div>

                            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                                <h3 className="text-lg font-semibold mb-4 border-b pb-2 dark:border-gray-700">Pump Geometry & Performance</h3>
                                <button onClick={handleCalculateGeometry} disabled={!canCalculateGeometry || localAiStatus.geometry} className="btn-primary w-full mb-4">
                                    {localAiStatus.geometry ? 'Calculating...' : 'Calculate Pump Geometry'}
                                </button>
                                {geometryResult ? (
                                    <>
                                        <GeometryResultDisplay result={geometryResult} />
                                        {session.performanceCurveData && (
                                            <div className="mt-6 pt-4 border-t dark:border-gray-700">
                                                <h4 className="font-semibold text-md mb-2 text-primary-600 dark:text-primary-400">Performance Curves</h4>
                                                <PerformanceChart
                                                    data={session.performanceCurveData}
                                                    designPoint={{ flowRate: pumpDesign.flowRate, head: geometryResult.performance.calculatedHead }}
                                                />
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <div className="text-center p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                                        <p className="text-sm text-gray-500 dark:text-gray-400">Geometry and performance results will appear here after calculation.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                    {activeTab === 'simulation' && (
                        <div className="space-y-6">
                            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                                <h3 className="text-lg font-semibold mb-4 border-b pb-2 dark:border-gray-700">Simulation & CAD Export</h3>
                                <div className="space-y-4">
                                    <button onClick={handleGenerateCfdProposal} disabled={!geometryResult || localAiStatus.cfdProposal} className="btn-primary w-full">
                                        {localAiStatus.cfdProposal ? 'Generating...' : 'View CFD Proposal'}
                                    </button>
                                    
                                    <button onClick={() => handleGenerateComponentGeometry(false)} disabled={!geometryResult || localAiStatus.componentGeometry} className="btn-primary w-full">
                                        {localAiStatus.componentGeometry ? 'Generating...' : 'View Conceptual CAD'}
                                    </button>
                                    
                                    <button onClick={() => handleGenerateComponentGeometry(true)} disabled={!geometryResult || localAiStatus.componentGeometry} className="btn-primary w-full">
                                        {localAiStatus.componentGeometry ? 'Generating...' : 'View Manufacturing CAD'}
                                    </button>
                                    
                                    <button onClick={() => handleGenerateSimulationGeometry(false, false, 0)} disabled={!geometryResult || localAiStatus.simulationGeometry} className="btn-primary w-full">
                                        {localAiStatus.simulationGeometry ? 'Generating...' : 'View Simulation Geometry'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                    {/* Design Finalization (remains outside tabs, or could be a separate tab) */}
                    <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                        <h3 className="text-lg font-semibold mb-4 border-b pb-2 dark:border-gray-700">Design Finalization</h3>
                        <div className="space-y-4">
                            <InputGroup label="Design Name">
                                <input type="text" value={designName} onChange={e => updateSession({ designName: e.target.value })} className={commonInputClasses} disabled={isLocked} placeholder="e.g., 'High-Viscosity Slurry Pump'"/>
                            </InputGroup>
                            <InputGroup label="Notes">
                                <textarea value={designNotes} onChange={e => updateSession({ designNotes: e.target.value })} rows={3} className={commonInputClasses} disabled={isLocked} placeholder="Add any notes or observations about this design..."></textarea>
                            </InputGroup>
                            <div className="flex flex-wrap gap-2">
                                {isLocked ? (
                                    <button onClick={handleReviseDesign} className="btn-secondary flex-grow">Revise Design</button>
                                ) : (
                                    <button onClick={handleFinalizeDesign} disabled={!geometryResult} className="btn-primary flex-grow">Finalize & Lock Design</button>
                                )}
                                <button onClick={handlePreparePdf} disabled={!geometryResult || localAiStatus.pdf} className="btn-secondary flex-grow">
                                    {localAiStatus.pdf ? 'Generating PDF...' : 'Export PDF Summary'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};