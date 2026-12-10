import React from 'react';

export default function StatusBadge({ status }) {
  const label = (status || 'pending').replace(/_/g, ' ');
  return <span className={`nx-status-pill nx-status-${status || 'pending'}`}>{label}</span>;
}
