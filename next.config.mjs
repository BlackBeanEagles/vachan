export default {
  webpack(config) {
    config.module.rules.push({ resourceQuery: /\burl\b/, type: "asset/resource" });
    return config;
  },
};
