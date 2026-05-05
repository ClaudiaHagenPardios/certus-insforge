import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { createClient } from '@supabase/supabase-js';
// bloomberg.css removed — terminal uses theme/terminal-theme.scss via CSS variables

// Supabase client
const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

interface ComponentMetadata {
  id: string;
  display_number: number;
  name: string;
  component_type: string;
  file_path: string;
  status: string;
  version: number;
  created_at: string;
  updated_at: string;
  notes?: string;
}

export const ComponentPreviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [components, setComponents] = useState<ComponentMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadComponents();
  }, []);

  const loadComponents = async () => {
    try {
      setLoading(true);
      const { data, error: fetchError } = await supabase
        .from('component_metadata')
        .select('*')
        .order('display_number');

      if (fetchError) throw fetchError;
      setComponents(data || []);
      setError(null);
    } catch (err) {
      setError('Failed to load components');
      console.error('Error loading components:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="component-preview-page">
        <div style={{ textAlign: 'center', padding: '40px' }}>
          Loading components...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="component-preview-page">
        <div style={{ textAlign: 'center', padding: '40px', color: '#da1e28' }}>
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="component-preview-page">
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '24px' }}>
        <button
          onClick={() => navigate(-1)}
          style={{
            background: 'transparent',
            border: '1px solid #333',
            color: '#fff',
            fontFamily: 'Bloomberg Terminal, SF Mono, monospace',
            fontSize: '12px',
            padding: '4px 12px',
            borderRadius: '2px',
            cursor: 'pointer',
            marginRight: '16px',
          }}
        >
          ← Back
        </button>
        <h1 style={{ margin: 0 }}>Component Preview System</h1>
      </div>

      {components.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px', color: '#a8a8a8' }}>
          <p>No components yet.</p>
          <p style={{ fontSize: '11px' }}>Upload a reference image in the chat to create the first component.</p>
        </div>
      ) : (
        <div className="component-grid">
          {components.map((component) => (
            <div key={component.id} className="component-card">
              <div className="component-card__number">#{component.display_number}</div>
              <div className="component-card__name">{component.name}</div>
              <div className="component-card__preview">
                <div style={{ textAlign: 'center', color: '#a8a8a8', fontSize: '11px' }}>
                  {component.component_type}
                </div>
              </div>
              <div className="component-card__status">
                Status: {component.status} | Version: {component.version}
              </div>
              {component.notes && (
                <div className="component-card__version" style={{ marginTop: '8px' }}>
                  {component.notes}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ComponentPreviewPage;
