/**
 * bootstrap 的 ESM 构建没有自带类型声明，而 `@types/bootstrap` 只覆盖包根
 * （CommonJS 入口）。这里把它重新导出给 ESM 路径，让「具名导入 Modal」
 * 既有正确类型、又能在浏览器构建与 SSR/测试下都工作。
 */
declare module 'bootstrap/dist/js/bootstrap.esm.js' {
  export * from 'bootstrap'
}
