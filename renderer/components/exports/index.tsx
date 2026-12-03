import React, {useMemo} from 'react';

import useExportsList from '../../hooks/exports/use-exports-list';
import Export from './export';

const Exports = () => {
  const {state = []} = useExportsList();

  const exportList = useMemo(() => state.reverse(), [state]);

  return (
    <div className="exports">
      {
        exportList.map(id => (
          <Export
            key={id}
            id={id}/>
        ))
      }
      <style jsx>{`
          .exports {
            flex: 1;
            overflow-y: auto;
            padding: 6px 0;
            background: var(--background-color);
          }
        `}</style>
    </div>
  );
};

export default Exports;
