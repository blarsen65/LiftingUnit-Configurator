import React from 'react';
import { Configurator } from '../components/Configurator';
import { Header } from '../components/Header';

const PumpConfiguratorPage: React.FC = () => {
  return (
    <div>
      <Header />
      <Configurator />
    </div>
  );
};

export default PumpConfiguratorPage;