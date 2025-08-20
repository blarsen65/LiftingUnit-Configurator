import React from 'react';

interface FooterProps {
    version: string;
}

export const Footer: React.FC<FooterProps> = ({ version }) => {
    return (
        <footer className="flex-shrink-0 bg-white dark:bg-gray-800 text-center p-2 border-t border-gray-200 dark:border-gray-700">
            <p className="text-xs text-gray-500 dark:text-gray-400">
                {version ? `${version} | ` : ''}Developed by Bjarne Larsen for Marlin AS.
            </p>
        </footer>
    );
};
