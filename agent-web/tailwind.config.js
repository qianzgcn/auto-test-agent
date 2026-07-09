/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // 关闭 preflight：AntD 5 自带基础样式，Tailwind 的元素重置会覆盖 AntD 的按钮/输入框等样式。
  // 关掉后 Tailwind 仅作为原子工具类（间距/布局/排版）使用，与 AntD 和平共处。
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {},
  },
  plugins: [],
}
