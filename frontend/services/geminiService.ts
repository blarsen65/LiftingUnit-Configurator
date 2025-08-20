import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import type { PumpDesign, FluidPropertiesResponse, FeasibilityResult, GeometryResult, CfdProposalData, CadFile, ManufacturingParameters, SimulationCase, MaterialRecommendations, PerformanceCurveData, User, UserRole } from '../types';

// --- API Configuration ---
const API_BASE_URL = '/api';

// --- Gemini API Initialization ---
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
const model = 'gemini-2.5-flash';

// --- Helper Functions ---

const parseJsonResponse = <T>(response: GenerateContentResponse): T => {
    const responseText = response.text;
    const cleanedText = responseText.trim().replace(/^```json\s*/, '').replace(/```$/, '');
    try {
        return JSON.parse(cleanedText) as T;
    } catch (error) {
        console.error("Failed to parse AI JSON response:", { responseText, cleanedText });
        throw new Error("The AI returned a response in an invalid format. Please try again.");
    }
};

const apiService = {
    async request(endpoint: string, options: RequestInit = {}) {
        const url = `${API_BASE_URL}${endpoint}`;
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers,
        };
        const config: RequestInit = {
            ...options,
            headers,
            credentials: 'include', // Send cookies with all requests
        };

        console.log(`[API Request] ${options.method || 'GET'}: ${url}`, { headers: config.headers });

        const response = await fetch(url, config);

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({ message: response.statusText }));
            console.error(`[API Error] ${options.method || 'GET'}: ${url}`, errorData);
            throw new Error(errorData.message || `Request failed with status ${response.status}`);
        }

        // Handle responses with no content
        if (response.status === 204 || response.headers.get("content-length") === "0") {
            return null;
        }

        return response.json();
    }
};

interface ComponentGeometryResponse {
    files: CadFile[];
    parameters: ManufacturingParameters | null;
}

export const geminiService = {
  // --- Auth & User Management ---
  async checkSession(): Promise<{ user: User | null }> {
    return apiService.request('/me');
  },

  async login(username: string, password: string): Promise<{ user: User }> {
    return apiService.request('/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  async logout(): Promise<void> {
    await apiService.request('/logout', { method: 'POST' });
  },

  async getUsers(): Promise<User[]> {
    return apiService.request('/admin/users');
  },

  async register(username: string, password: string, role: UserRole): Promise<{ user: User }> {
    return apiService.request('/admin/register', {
      method: 'POST',
      body: JSON.stringify({ username, password, role }),
    });
  },

  async updateUserRole(userId: number, role: UserRole): Promise<User> {
    return apiService.request(`/admin/users/${userId}`,
    {
      method: 'PUT',
      body: JSON.stringify({ role }),
    });
  },

  async deleteUser(userId: number): Promise<void> {
    await apiService.request(`/admin/users/${userId}`, { method: 'DELETE' });
  },

  // --- AI Services ---
  async getFluidVariants(baseFluid: string): Promise<string[]> {
    const response = await ai.models.generateContent({
      model,
      contents: `List up to 5 common, specific variants for the fluid type "${baseFluid}". For example, for "Drilling Mud", you could return "Oil-Based Drilling Mud". Return your answer as a JSON object with a single key "variants" which is an array of strings.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            variants: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'List of fluid variants.'
            },
          },
        },
      },
    });
    const result = parseJsonResponse<{ variants: string[] }>(response);
    return result.variants;
  },

  async getFluidProperties(fluidVariant: string): Promise<FluidPropertiesResponse> {
    const response = await ai.models.generateContent({
      model,
      contents: `For the fluid "${fluidVariant}", provide typical properties for a progressive cavity pump application. Give a reasonable min, max, and default viscosity in cP. Give a reasonable min, max, and default specific gravity. Also provide a brief "aiNote" (max 20 words) explaining the typical characteristics. Return a JSON object.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            viscosity: {
              type: Type.OBJECT,
              properties: {
                min: { type: Type.NUMBER, description: 'Minimum viscosity in cP.' },
                max: { type: Type.NUMBER, description: 'Maximum viscosity in cP.' },
                default: { type: Type.NUMBER, description: 'Default viscosity in cP.' },
              },
            },
            specificGravity: {
              type: Type.OBJECT,
              properties: {
                min: { type: Type.NUMBER, description: 'Minimum specific gravity.' },
                max: { type: Type.NUMBER, description: 'Maximum specific gravity.' },
                default: { type: Type.NUMBER, description: 'Default specific gravity.' },
              },
            },
            aiNote: { type: Type.STRING, description: 'A brief note on fluid characteristics.' },
          },
        },
      },
    });
    return parseJsonResponse<FluidPropertiesResponse>(response);
  },
  
  async getMaterialRecommendations(design: PumpDesign): Promise<MaterialRecommendations> {
      const { fluidVariant, temperature, solidsConcentrationPercent } = design;
      const response = await ai.models.generateContent({
          model,
          contents: `You are a materials engineer specializing in elastomers and metals for pumps. For a fluid of type "${fluidVariant}" at ${temperature}°C with ${solidsConcentrationPercent}% solids, recommend materials for a progressive cavity pump.
          Provide 3-4 common stator elastomer options and 2-3 common rotor material options. For each option, provide a brief "rationale" (max 20 words).
          Based on the inputs, also provide the "defaultStator" and "defaultRotor" you would choose. Return a JSON object.`,
          config: {
              responseMimeType: "application/json",
              responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                      statorOptions: {
                          type: Type.ARRAY,
                          items: {
                              type: Type.OBJECT,
                              properties: {
                                  value: { type: Type.STRING },
                                  rationale: { type: Type.STRING },
                              },
                          },
                      },
                      rotorOptions: {
                          type: Type.ARRAY,
                          items: {
                              type: Type.OBJECT,
                              properties: {
                                  value: { type: Type.STRING },
                                  rationale: { type: Type.STRING },
                              },
                          },
                      },
                      defaultStator: { type: Type.STRING },
                      defaultRotor: { type: Type.STRING },
                  },
              },
          },
      });
      return parseJsonResponse<MaterialRecommendations>(response);
  },

  async checkDesignFeasibility(design: PumpDesign): Promise<FeasibilityResult> {
    const { flowRate, differentialPressure, temperature, viscosity, specificGravity, maxParticleSizeMm, solidsConcentrationPercent, maxLength, maxOuterDiameter, geometryType, maxRpm } = design;

    const response = await ai.models.generateContent({
      model,
      contents: `You are a PC Pump application engineer. Analyze the following design parameters and assess its feasibility.
Your primary focus is on physical and mechanical possibility, not on optimal efficiency.

- **Status must be one of: "Feasible", "Challenging", or "Not Feasible".**
- Provide a concise, single-sentence "rationale".

**Evaluation Guidelines:**
- **"Feasible":** The design is well within standard operating envelopes for PC pumps.
- **"Challenging":** The design is possible but pushes limits (e.g., high RPM for the viscosity, high pressure for the geometry). Low-viscosity fluids like water at high pressure might fall here due to slip, but are not necessarily "Not Feasible".
- **"Not Feasible":** The design violates a hard physical constraint. Examples: required RPM is absurdly high (>1000 RPM), pressure is impossible for a single-stage pump of this geometry (>100 bar), or the max particle size is larger than what the pump geometry could pass.

**Important Context on Low-Viscosity Fluids:** PC pumps can be inefficient with low-viscosity fluids (like water, < 5 cP) at high pressures due to internal slip. Do NOT automatically mark these cases as "Not Feasible". Assess if the duty point is achievable, even if it requires high speed. Flag it as "Challenging" with a note about potential high slip and low efficiency.

**Design Data (Units are critical):**
- Flow Rate: ${flowRate} m³/h
- Pressure: ${differentialPressure} bar
- Temperature: ${temperature} °C
- Viscosity: ${viscosity} cP
- Solids: ${solidsConcentrationPercent}% at ${maxParticleSizeMm}mm
- Geometry: ${geometryType}
- Constraints: Max Length=${maxLength}m, Max OD=${maxOuterDiameter}m, Max RPM=${maxRpm}

Return a JSON object.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            status: { type: Type.STRING, description: 'Feasibility status: Feasible, Challenging, or Not Feasible.' },
            rationale: { type: Type.STRING, description: 'A concise rationale for the status.' },
          },
        },
      },
    });
    return parseJsonResponse<FeasibilityResult>(response);
  },

  async calculateGeometry(design: PumpDesign): Promise<GeometryResult> {
    const response = await ai.models.generateContent({
      model,
      contents: `You are an expert Progressive Cavity (PC) Pump design engineer. Based on the following design parameters, calculate the detailed pump geometry and performance characteristics.
      - Your calculations must be realistic and reflect the relationships between the inputs.
      - For clogging risk, provide a level ('Low', 'Medium', 'High') and a rationale.
      - The AI rationale should explain the basis for your calculation and any key assumptions.
      Design Input: ${JSON.stringify(design)}
      Return a JSON object strictly following the provided schema.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            physical: {
              type: Type.OBJECT, properties: {
                rotorMajorDiameter: { type: Type.NUMBER },
                statorMinorDiameter: { type: Type.NUMBER },
                length: { type: Type.NUMBER },
                weight: { type: Type.NUMBER },
              }
            },
            performance: {
              type: Type.OBJECT, properties: {
                powerRequirement: { type: Type.NUMBER },
                nominalFlow: { type: Type.NUMBER },
                efficiency: { type: Type.NUMBER },
                hydraulicPower: { type: Type.NUMBER },
                calculatedHead: { type: Type.NUMBER },
                operatingRpm: { type: Type.NUMBER },
                maxPassableParticleSizeMm: { type: Type.NUMBER },
                cloggingRisk: {
                  type: Type.OBJECT, properties: {
                    level: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                  }
                },
              }
            },
            mechanical: {
              type: Type.OBJECT, properties: {
                requiredTorque: { type: Type.NUMBER },
                driveShaftDiameter: { type: Type.NUMBER },
                shaftSealType: { type: Type.STRING },
                flexibleJointType: { type: Type.STRING },
                bearingArrangement: { type: Type.STRING },
              }
            },
            aiRationale: {
              type: Type.OBJECT, properties: {
                basis: { type: Type.STRING },
                notes: { type: Type.STRING },
              }
            },
          },
        },
      },
    });
    return parseJsonResponse<GeometryResult>(response);
  },
  
  async generatePerformanceCurves(design: PumpDesign, geometry: GeometryResult): Promise<PerformanceCurveData> {
      const response = await ai.models.generateContent({
          model,
          contents: `You are a pump performance simulation specialist. For a PC pump with the following design and calculated geometry, generate a performance curve.
          - The curve should cover a range from 0 flow up to ~120% of the nominal flow rate.
          - Generate 8-10 distinct data points for the curve.
          - For each point, provide the "flowRate" (m³/h), "head" (m), and required "power" (kW).
          - Provide a brief qualitative "notes" field (max 30 words) analyzing the curve shape (e.g., "steep curve, good for pressure regulation" or "flat curve, good for varying flow").
          Design: ${JSON.stringify(design)}
          Geometry: ${JSON.stringify(geometry)}
          Return a JSON object.`,
          config: {
              responseMimeType: "application/json",
              responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                      points: {
                          type: Type.ARRAY,
                          items: {
                              type: Type.OBJECT,
                              properties: {
                                  flowRate: { type: Type.NUMBER },
                                  head: { type: Type.NUMBER },
                                  power: { type: Type.NUMBER },
                              }
                          }
                      },
                      notes: { type: Type.STRING }
                  }
              }
          }
      });
      return parseJsonResponse<PerformanceCurveData>(response);
  },

  async generateCfdProposal(geometry: GeometryResult, design: PumpDesign): Promise<CfdProposalData> {
      const response = await ai.models.generateContent({
          model,
          contents: `You are a senior CFD/FEA simulation engineer. Based on the provided pump design and calculated geometry, generate a comprehensive simulation proposal.
          - Create an "overallObjective" for the simulation plan.
          - Propose exactly 4 simulation cases: 2 CFD (e.g., performance, cavitation) and 2 FEM (e.g., rotor stress, stator contact).
          - For each case, populate all fields of the SimulationCase schema realistically and professionally.
          - Keep all descriptions and rationales concise.
          Design: ${JSON.stringify(design)}
          Geometry: ${JSON.stringify(geometry)}
          Return a JSON object.`,
          config: {
              responseMimeType: "application/json",
              responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                      overallObjective: { type: Type.STRING },
                      simulationCases: {
                          type: Type.ARRAY,
                          items: {
                              type: Type.OBJECT,
                              properties: {
                                  id: { type: Type.STRING },
                                  title: { type: Type.STRING },
                                  description: { type: Type.STRING },
                                  analysisSetup: { type: Type.OBJECT, properties: { simulationType: { type: Type.STRING }, turbulenceModel: { type: Type.STRING }, timeDependency: { type: Type.STRING } } },
                                  material: { type: Type.OBJECT, properties: { fluidModel: { type: Type.STRING }, viscosityModel: { type: Type.STRING }, details: { type: Type.STRING } } },
                                  boundaryConditions: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { name: { type: Type.STRING }, type: { type: Type.STRING }, settings: { type: Type.STRING } } } },
                                  numerics: { type: Type.OBJECT, properties: { relaxationType: { type: Type.STRING }, solvers: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { parameter: { type: Type.STRING }, solver: { type: Type.STRING } } } } } },
                                  resultControls: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { name: { type: Type.STRING }, type: { type: Type.STRING }, details: { type: Type.STRING } } } },
                                  expectedResults: { type: Type.ARRAY, items: { type: Type.STRING } },
                                  meshStrategy: { type: Type.STRING }
                              }
                          }
                      }
                  }
              }
          }
      });
      // The model won't generate stable IDs, so we'll add them post-hoc
      const proposal = parseJsonResponse<CfdProposalData>(response);
      proposal.simulationCases.forEach((c, i) => {
          c.id = `ai_${Date.now()}_${i + 1}`;
      });
      return proposal;
  },

  async discoverMoreAnalyses(prompt: string): Promise<SimulationCase[]> {
    const response = await ai.models.generateContent({
        model,
        contents: `You are a simulation expert. Based on the user's prompt "${prompt}", suggest 2-3 conceptual simulation cases that could be performed.
        - The cases should be distinct from each other.
        - For each case, provide a "title" and a concise "description".
        - Populate the other schema fields with placeholder text like "To be defined".
        Return a JSON object with a key "results" containing an array of simulation cases.`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    results: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                id: { type: Type.STRING },
                                title: { type: Type.STRING },
                                description: { type: Type.STRING },
                                expectedResults: { type: Type.ARRAY, items: { type: Type.STRING } },
                                analysisSetup: { type: Type.OBJECT, properties: { simulationType: { type: Type.STRING }, turbulenceModel: { type: Type.STRING }, timeDependency: { type: Type.STRING } } },
                                material: { type: Type.OBJECT, properties: { fluidModel: { type: Type.STRING }, viscosityModel: { type: Type.STRING }, details: { type: Type.STRING } } },
                                meshStrategy: { type: Type.STRING }
                            }
                        }
                    }
                }
            }
        }
    });

    const parsed = parseJsonResponse<{ results: SimulationCase[] }>(response);
    parsed.results.forEach((c, i) => {
        c.id = `ai_discovered_${Date.now()}_${i}`;
        c.isCustom = true; // Mark as conceptual/discovered
    });
    return parsed.results;
  },
  
  // --- MOCKED SERVICES ---
  // These represent calls to a different kind of backend (e.g., a CAD generation service)
  // and are kept as mocks for this frontend-focused implementation.
  async generateSimulationGeometry(selectedSimulations: string[], includeExtensions: boolean, generateRotated: boolean, rotationSteps: number): Promise<CadFile[]> {
      await new Promise(resolve => setTimeout(resolve, 1500));
      const files: CadFile[] = [];
      const hasCfd = selectedSimulations.some(s => s.toLowerCase().includes('cfd'));

      if (!hasCfd) {
           return [{fileName: 'No CFD analysis selected.', description: 'Simulation geometry is only generated for CFD cases.'}]
      }

      if (generateRotated) {
          const angleIncrement = 360 / rotationSteps;
          for (let i = 0; i < rotationSteps; i++) {
              const angle = Math.round(i * angleIncrement);
              files.push({
                  fileName: `fluid_volume_rot_${String(angle).padStart(3, '0')}deg.step`,
                  description: `Fluid domain for quasi-transient analysis, rotor at ${angle}° position.`
              });
          }
      } else {
          files.push({
              fileName: `fluid_volume${includeExtensions ? '_with_extensions' : ''}.step`,
              description: `The internal fluid domain for CFD analysis. ${includeExtensions ? 'Includes 5D inlet and 10D outlet pipe extensions for flow stabilization.' : 'Core pump volume only.'}`
          });
          files.push({
              fileName: 'rotating_zone_mrf.step',
              description: 'A cylindrical volume encompassing the rotor, intended for use as the Multiple Reference Frame (MRF) rotating zone in the CFD setup.'
          });
      }
      
      return files;
  },

  async generateComponentGeometry(design: PumpDesign, isManufacturing: boolean): Promise<ComponentGeometryResponse> {
    await new Promise(resolve => setTimeout(resolve, 1200));
    const suffix = isManufacturing ? 'MANUFACTURING' : 'CONCEPTUAL';
    const descriptionSuffix = isManufacturing 
        ? 'This is a final, validated model intended for production.'
        : 'This is a preliminary model for design review and space claim purposes only.';

    const files = [
        {
            fileName: `rotor_solid_${suffix}.step`,
            description: `Solid model of the pump rotor. ${descriptionSuffix}`
        },
        {
            fileName: `stator_solid_${suffix}.step`,
            description: `Solid model of the stator assembly. ${descriptionSuffix}`
        }
    ];

    let parameters: ManufacturingParameters | null = null;
    if (isManufacturing) {
        const rotorMajorDiameter = design.maxOuterDiameter * 0.4 * 1000;
        parameters = {
            eccentricity: parseFloat((rotorMajorDiameter / 25).toFixed(2)),
            rotorPitch: parseFloat((rotorMajorDiameter * 4.5).toFixed(1)),
        };
    }

    return { files, parameters };
  },
};