
import React from 'react';
import { AIStatus } from '../types';

interface StatusIndicatorProps {
    status: AIStatus;
}

const statusConfig = {
    [AIStatus.Ready]: { text: 'Ready', color: 'bg-green-500' },
    [AIStatus.Processing]: { text: 'Processing...', color: 'bg-yellow-500 animate-pulse' },
    [AIStatus.Success]: { text: 'Success', color: 'bg-blue-500' },
    [AIStatus.Error]: { text: 'Error', color: 'bg-red-500' },
};

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ status }) => {
    const { text, color } = statusConfig[status];

    return (
        <div className="flex items-center space-x-2">
            <span className="relative flex h-3 w-3">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${color} opacity-75`}></span>
                <span className={`relative inline-flex rounded-full h-3 w-3 ${color}`}></span>
            </span>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{text}</span>
        </div>
    );
};
