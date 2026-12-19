// So plain tsc can import components; svelte-check reads the real files and checks them.
declare module '*.svelte' {
  import type { Component } from 'svelte';
  const component: Component<any>;
  export default component;
}
