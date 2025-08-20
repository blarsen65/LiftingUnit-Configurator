import type { PumpDesign, FeasibilityResult } from './types';
import { UnitSystem, FeasibilityStatus } from './types';

export const GEOMETRY_TYPES = [
  {
    value: "1:2 Standard",
    label: "1:2 Standard (Balanced)",
    priority: "Balanced",
    description: "A balanced, general-purpose geometry offering a good compromise between flow, pressure, and size. Ideal for a wide range of applications.",
  },
  {
    value: "1:2 Compact",
    label: "1:2 Compact (Space-Saving)",
    priority: "Compact",
    description: "Prioritizes a shorter pump length for installations with space constraints. May have slightly lower efficiency than a standard design.",
  },
  {
    value: "2:3 High Flow",
    label: "2:3 High Flow (Max Throughput)",
    priority: "High Flow",
    description: "Maximizes the volumetric flow rate for a given pump diameter. Best for fluid transfer applications where pressure is secondary.",
  },
  {
    value: "2:3 High Pressure",
    label: "2:3 High Pressure (Max Head)",
    priority: "High Pressure",
    description: "Designed for generating high differential pressures. Uses a longer sealing line to handle challenging high-pressure applications.",
  },
  {
    value: "4:5 Even Wall",
    label: "4:5 Even Wall (Durability)",
    priority: "Even Wall",
    description: "Features a uniform stator elastomer thickness, which improves heat dissipation and extends service life in hot or demanding applications.",
  },
];

export const INITIAL_PUMP_DESIGN: PumpDesign = {
    flowRate: 100,
    differentialPressure: 50,
    temperature: 25,
    unitSystem: UnitSystem.Metric,
    baseFluid: "Drilling Mud",
    fluidVariant: "",
    viscosity: 1000,
    specificGravity: 1.2,
    statorMaterial: "",
    rotorMaterial: "",
    maxParticleSizeMm: 3,
    solidsConcentrationPercent: 10,
    maxLength: 5,
    maxOuterDiameter: 0.3,
    geometryType: "1:2 Standard",
    maxRpm: 300,
};

export const INITIAL_FEASIBILITY_RESULT: FeasibilityResult = {
    status: FeasibilityStatus.NotChecked,
    rationale: "Awaiting feasibility check. Please input all parameters and click 'Check Feasibility with AI'.",
};