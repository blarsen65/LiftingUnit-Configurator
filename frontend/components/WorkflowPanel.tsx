import React from 'react';

interface WorkflowPanelProps {
  currentStep: number;
}

const WorkflowPanel: React.FC<WorkflowPanelProps> = ({ currentStep }) => {
  const steps = [
    'Define Pumping Fluid',
    'Define Pump Construction',
    'Define Performance Targets',
    'Design Feasibility Check',
    'Pump Geometry & Performance',
    'Design Finalization & Evaluation',
  ];

  return (
    <div className="p-4 bg-gray-100 dark:bg-gray-800 rounded-lg shadow-md">
      <h2 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">Design Workflow</h2>
      <ul className="space-y-2">
        {steps.map((step, index) => (
          <li
            key={index}
            className={`p-2 rounded-md ${
              index + 1 === currentStep
                ? 'bg-blue-500 text-white'
                : 'bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white'
            }`}
          >
            {`Step ${index + 1}: ${step}`}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default WorkflowPanel;
