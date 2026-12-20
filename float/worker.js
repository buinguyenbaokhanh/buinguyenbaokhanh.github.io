// All calculations and exports stay on this device.
importScripts('./runtime/pyodide.js', './runtime/highs.js');
const folder = new URL('runtime/', self.location.href).href;
async function initialise() {
  const [py, solver, source] = await Promise.all([
    loadPyodide({indexURL: folder}),
    Module({locateFile: name => folder + name}),
    fetch(folder + 'float.zip').then(r => { if (!r.ok) throw Error('Engine missing'); return r.arrayBuffer(); })
  ]);
  self.highs = solver;
  py.unpackArchive(source, 'zip');
  return py.runPython('from browser import handle\nhandle');
}
initialise().then(run => {
  self.onmessage = ({data}) => {
    try {
      const result = JSON.parse(run(JSON.stringify(data)));
      self.postMessage({id:data.id,...result});
    } catch(e) {
      console.error(e);
      self.postMessage({id:data.id, error:'Calculation failed. Check your inputs and retry.'});
    }
  };
  self.postMessage({ready:true});
}).catch(e => {console.error(e); self.postMessage({failed:String(e)});});
