export type UserRole = 'admin' | 'approver' | 'user';

export interface User {
  id: number;
  name: string;
  role: UserRole;
}

export enum UnitSystem {
  Metric = 'Metric',
  Imperial = 'Imperial',
}

export enum AIStatus {
  Ready = 'Ready',
  Processing = 'Processing',
  Success = 'Success',
  Error = 'Error',
}

export enum FeasibilityStatus {
  Feasible = 'Feasible',
  Challenging = 'Challenging',
  NotFeasible = 'Not Feasible',
  NotChecked = 'Not Checked',
}

export enum CloggingRiskLevel {
    Low = 'Low',
    Medium = 'Medium',
    High = 'High',
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  message: string;
  type: ToastType;
}

export interface PumpDesign {
  // Operating Parameters
  flowRate: number;
  differentialPressure: number;
  temperature: number;
  unitSystem: UnitSystem;

  // Fluid Properties
  baseFluid: string;
  fluidVariant: string;
  viscosity: number;
  specificGravity: number;
  statorMaterial: string;
  rotorMaterial: string;
  maxParticleSizeMm: number;
  solidsConcentrationPercent: number;

  // Design Constraints
  maxLength: number;
  maxOuterDiameter: number;
  geometryType: string;
  maxRpm: number;
}

export interface FluidPropertiesResponse {
    viscosity: { min: number; max: number; default: number };
    specificGravity: { min: number; max: number; default: number };
    aiNote: string;
}

export interface MaterialOption {
    value: string;
    rationale: string;
}

export interface MaterialRecommendations {
    statorOptions: MaterialOption[];
    rotorOptions: MaterialOption[];
    defaultStator: string;
    defaultRotor: string;
}

export interface FeasibilityResult {
  status: FeasibilityStatus;
  rationale: string;
}

export interface GeometryResult {
    physical: {
        rotorMajorDiameter: number;
        statorMinorDiameter: number;
        length: number;
        weight: number;
    };
    performance: {
        powerRequirement: number;
        nominalFlow: number;
        efficiency: number;
        hydraulicPower: number;
        calculatedHead: number;
        operatingRpm: number;
        maxPassableParticleSizeMm: number;
        cloggingRisk: {
            level: CloggingRiskLevel;
            rationale: string;
        };
    };
    mechanical: {
        requiredTorque: number;
        driveShaftDiameter: number;
        shaftSealType: string;
        flexibleJointType: string;
        bearingArrangement: string;
    };
    aiRationale: {
        basis: string;
        notes: string;
    };
}

export interface SimulationCase {
    id: string; // Unique identifier
    isCustom?: boolean; // Flag for user-defined cases
    title: string;
    description: string;
    analysisSetup: {
        simulationType: string;
        turbulenceModel: string;
        timeDependency: string;
    };
    material: {
        fluidModel: string;
        viscosityModel: string;
        details: string;
    };
    boundaryConditions: {
        name: string;
        type: string;
        settings: string;
    }[];
    numerics: {
        relaxationType: string;
        solvers: { parameter: string; solver: string }[];
    };
    resultControls: {
        name: string;
        type: string;
        details: string;
    }[];
    expectedResults: string[];
    meshStrategy: string;
}

export interface CfdProposalData {
    overallObjective: string;
    simulationCases: SimulationCase[];
}

export interface CadFile {
    fileName: string;
    description: string;
}

export interface ManufacturingParameters {
  eccentricity: number;
  rotorPitch: number;
}

export interface PerformanceCurvePoint {
    flowRate: number; // m³/h
    head: number;     // m
    power: number;    // kW
}

export interface PerformanceCurveData {
    points: PerformanceCurvePoint[];
    notes: string; // AI's qualitative analysis of the curve
}

export interface DesignSession {
  // Core Design & Results
  pumpDesign: PumpDesign;
  feasibilityResult: FeasibilityResult;
  geometryResult: GeometryResult | null;
  performanceCurveData?: PerformanceCurveData | null;
  cfdProposal: CfdProposalData | null;
  selectedSimulations: SimulationCase[];
  simulationFiles: CadFile[] | null;
  conceptualComponentFiles: CadFile[] | null;
  manufacturingComponentFiles: CadFile[] | null;
  manufacturingParameters: ManufacturingParameters | null;

  // UI & Workflow State
  selectionConfirmed: boolean;
  
  // Versioning & Metadata
  designState: 'Draft' | 'Validated';
  designVersion: number;
  designName: string;
  designNotes: string;
}

export interface SessionContextType {
    // App data session
    session: DesignSession;
    lastSaved: string | null;
    isSaving: boolean;
    updateSession: (updates: Partial<DesignSession> | ((prev: DesignSession) => Partial<DesignSession>)) => void;
    createNewSession: () => void;
    saveSession: () => void;
    
    // AI status
    aiStatus: AIStatus;
    setAiStatus: React.Dispatch<React.SetStateAction<AIStatus>>;

    // Auth state
    currentUser: User | null;
    isAuthenticated: boolean;
    isLoadingAuth: boolean;
    login: (username: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
}