
import React from 'react';
import { FeasibilityStatus } from '../types';

interface ResultsCardProps {
    title: string;
    status: FeasibilityStatus;
    children: React.ReactNode;
}

const statusStyles: { [key in FeasibilityStatus]: string } = {
    [FeasibilityStatus.Feasible]: 'border-green-500',
    [FeasibilityStatus.Challenging]: 'border-yellow-500',
    [FeasibilityStatus.NotFeasible]: 'border-red-500',
    [FeasibilityStatus.NotChecked]: 'border-gray-400',
};

export const ResultsCard: React.FC<ResultsCardProps> = ({ title, status, children }) => {
    return (
        <div className={`flex-1 p-4 border-l-4 rounded-r-lg bg-gray-50 dark:bg-gray-700 ${statusStyles[status]}`}>
            <h3 className="font-semibold text-md mb-2">{title}</h3>
            <div className="text-sm text-gray-700 dark:text-gray-300">
                {children}
            </div>
        </div>
    );
};
