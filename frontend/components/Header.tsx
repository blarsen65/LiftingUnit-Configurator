import React from 'react';
import { StatusIndicator } from './StatusIndicator';
import { DarkModeToggle } from './DarkModeToggle';
import { useSession } from '../contexts/SessionContext';

const SessionControls: React.FC = () => {
    const { lastSaved, isSaving, createNewSession, saveSession } = useSession();

    const handleSave = () => {
        saveSession();
    }

    const handleNew = () => {
        if(window.confirm('Are you sure you want to start a new session? Any unsaved changes will be lost.')) {
            createNewSession();
        }
    }

    return (
        <div className="flex items-center gap-4">
            <div className="text-sm w-48 text-right">
                {isSaving ? (
                     <span className="font-semibold text-yellow-600 dark:text-yellow-400 animate-pulse">Saving...</span>
                ) : (
                    <>
                        <span className="text-gray-500 dark:text-gray-400">Last Saved: </span>
                        <span className="font-semibold">{lastSaved ? new Date(lastSaved).toLocaleTimeString() : 'Never'}</span>
                    </>
                )}
            </div>
            <button onClick={handleSave} className="btn-secondary text-sm" disabled={isSaving}>Save Now</button>
            <button onClick={handleNew} className="btn-primary text-sm">New Session</button>
        </div>
    );
}

const AuthControls: React.FC = () => {
    const { currentUser, logout } = useSession();

    return (
        <div className="flex items-center gap-2">
            {currentUser && (
                <span className="text-sm text-gray-600 dark:text-gray-300">
                    Welcome, <span className="font-semibold">{currentUser.name} ({currentUser.role})</span>
                </span>
            )}
            <button onClick={logout} className="btn-secondary text-sm">Logout</button>
        </div>
    );
}

export const Header: React.FC = () => {
    const { session, aiStatus } = useSession();
    
    return (
        <header className="bg-white dark:bg-gray-800 shadow-md sticky top-0 z-20">
            <div className="container mx-auto px-4 py-3 flex justify-between items-center">
                <div className='flex-shrink-0'>
                    <h1 className="text-xl md:text-2xl font-bold text-primary-600 dark:text-primary-400">
                        Intelligent Progressive Cavity Pump Design
                    </h1>
                     {session.designName && (
                        <div className="text-xs md:text-sm text-gray-500 dark:text-gray-400 font-mono">
                           <span className='font-bold'>{session.designName}</span> / v{session.designVersion}
                        </div>
                    )}
                </div>
                <div className="hidden lg:flex items-center gap-4">
                     <SessionControls />
                     <AuthControls />
                </div>
                <div className="flex items-center gap-4">
                    <StatusIndicator status={aiStatus} />
                    <DarkModeToggle />
                </div>
            </div>
            <div className="lg:hidden bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 p-2 flex flex-col items-center gap-2">
                <SessionControls />
                <AuthControls />
            </div>
        </header>
    );
};