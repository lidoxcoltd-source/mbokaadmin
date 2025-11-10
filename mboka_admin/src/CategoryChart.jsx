import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { FiBarChart2 } from 'react-icons/fi';

export const CategoryChart = ({ data }) => (
  <div className="panel">
    <header className="panel-header">
      <h3><FiBarChart2 aria-hidden="true" /> Products per Category</h3>
    </header>
    <div className="panel-body" style={{ height: '350px' }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 5, right: 20, left: -10, bottom: 5 }}
          aria-label="Products per category chart"
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="name" />
          <YAxis allowDecimals={false} />
          <Tooltip cursor={{ fill: 'var(--color-bg-subtle)' }} />
          <Legend />
          <Bar dataKey="count" fill="var(--color-primary)" name="Products" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  </div>
);