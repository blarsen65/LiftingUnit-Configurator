import React from 'react';
import LiveSimulator from '../components/LiveSimulator';
import Reports from '../components/Reports';

const DashboardPage: React.FC = () => {
  return (
    <div>
      <h1>Welcome to the Dashboard</h1>
      <p>This is the main application area. From here you can navigate to different modules.</p>
      <div className="mt-8">
        <LiveSimulator />
      </div>
      <div className="mt-8">
        <Reports />
      </div>
    </div>
  );
};

export default DashboardPage;