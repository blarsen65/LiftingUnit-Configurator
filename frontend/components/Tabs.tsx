
import React from 'react';

export interface Tab {
    id: string;
    label: string;
    disabled?: boolean;
    tooltip?: string;
}

interface TabsProps {
    tabs: Tab[];
    activeTab: string;
    setActiveTab: (id: string) => void;
}

const TabButton: React.FC<{ tab: Tab; isActive: boolean; onClick: () => void }> = ({ tab, isActive, onClick }) => {
    const baseClasses = 'px-4 py-3 font-bold text-lg focus:outline-none transition-colors duration-200';
    const activeClasses = 'border-b-4 border-primary-500 text-primary-600 dark:text-primary-400';
    const inactiveClasses = 'border-b-4 border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200';
    const disabledClasses = 'text-gray-400 dark:text-gray-600 cursor-not-allowed';

    const button = (
        <button
            onClick={onClick}
            disabled={tab.disabled}
            className={`${baseClasses} ${tab.disabled ? disabledClasses : (isActive ? activeClasses : inactiveClasses)}`}
        >
            {tab.label}
        </button>
    );

    if (tab.disabled && tab.tooltip) {
        return (
            <div className="relative group">
                {button}
                <div className="absolute top-full mt-2 w-72 p-3 text-sm text-white bg-gray-800 rounded-md shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10 pointer-events-none">
                    {tab.tooltip}
                </div>
            </div>
        );
    }
    return button;
};


export const Tabs: React.FC<TabsProps> = ({ tabs, activeTab, setActiveTab }) => {
    return (
        <div className="border-b border-gray-200 dark:border-gray-700">
            <nav className="-mb-px flex space-x-6" aria-label="Tabs">
                {tabs.map((tab) => (
                    <TabButton
                        key={tab.id}
                        tab={tab}
                        isActive={activeTab === tab.id}
                        onClick={() => setActiveTab(tab.id)}
                    />
                ))}
            </nav>
        </div>
    );
};
