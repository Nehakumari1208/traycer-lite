'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import ImpactAnalysis from '../components/analysis/ImpactAnalysis';

export default function ImpactPage() {
  const searchParams = useSearchParams();
  const [initialNodeId, setInitialNodeId] = useState<string>('');
  const [initialType, setInitialType] = useState<string>('impact');

  useEffect(() => {
    const nodeId = searchParams?.get('nodeId') || '';
    const type = searchParams?.get('type') || 'impact';
    
    setInitialNodeId(nodeId);
    setInitialType(type);
  }, [searchParams]);

  return (
    <div className="min-h-screen">
      <div className="container mx-auto px-4 py-8">
        <ImpactAnalysis 
          initialNodeId={initialNodeId}
          initialAnalysisType={initialType}
        />
      </div>
    </div>
  );
}