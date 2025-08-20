import React from 'react';
import { NavLink } from 'react-router-dom';

const MainConfiguratorOverviewPage: React.FC = () => {
  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold mb-6">Lifting Unit Configurator Overview</h1>
      <p className="text-lg mb-8">Select a component to configure or assemble your Lifting Unit.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <NavLink to="/configurator" className="block p-6 bg-white dark:bg-gray-800 rounded-lg shadow-md hover:shadow-lg transition-shadow duration-200">
          <h2 className="text-xl font-semibold mb-2">Pump Unit</h2>
          <p className="text-gray-600 dark:text-gray-400">Configure the core pump element.</p>
        </NavLink>

        <div className="block p-6 bg-white dark:bg-gray-800 rounded-lg shadow-md opacity-70 cursor-not-allowed">
          <h2 className="text-xl font-semibold mb-2">Drive Chain</h2>
          <p className="text-gray-600 dark:text-gray-400">Coming soon: Configure the drive system.</p>
        </div>

        <div className="block p-6 bg-white dark:bg-gray-800 rounded-lg shadow-md opacity-70 cursor-not-allowed">
          <h2 className="text-xl font-semibold mb-2">PM Electric Motor</h2>
          <p className="text-gray-600 dark:text-gray-400">Coming soon: Select and configure the motor.</p>
        </div>

        <div className="block p-6 bg-blue-100 dark:bg-blue-900 rounded-lg shadow-md md:col-span-2 lg:col-span-3">
          <h2 className="text-2xl font-bold mb-2 text-blue-800 dark:text-blue-200">Lifting Unit Assembly</h2>
          <p className="text-blue-700 dark:text-blue-300">Combine configured components into a complete lifting unit.</p>
          <p className="text-sm text-blue-600 dark:text-blue-400 mt-2">Coming soon: This section will integrate the selected Pump Unit, Drive Chain, and PM Electric Motor.</p>
        </div>
      </div>
    </div>
  );
};

export default MainConfiguratorOverviewPage;
