/**
 * Host-React PanelShell primitive (flex root + owned scroll port + @container host).
 * Pass the host `React` reference from `require('react')` inside window.__ModuleLoader__.
 */
export function createPanelShell(React) {
  const h = React.createElement;
  return function PanelShell({
    skin = 'native',
    density = 'comfortable',
    dark = false,
    hostClearance = false,
    className = '',
    topbar = null,
    footer = null,
    children,
  }) {
    const rootProps = {
      className: `dui-root dui-panel${hostClearance ? ' dui-panel--host-clearance' : ''}${className ? ` ${className}` : ''}`,
      'data-dui-skin': skin === 'paper' ? 'paper' : undefined,
      'data-dui-density': density === 'compact' ? 'compact' : undefined,
      'data-theme': dark ? 'dark' : undefined,
    };
    return h(
      'div',
      rootProps,
      topbar,
      h('div', { className: 'dui-panel-scroll' }, h('div', { className: 'dui-panel-inner' }, children)),
      footer
    );
  };
}
