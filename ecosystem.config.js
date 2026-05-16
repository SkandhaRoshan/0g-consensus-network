module.exports = {
  apps: [{
    name: 'consensus-agent-runtime',
    script: './dist/index.js',
    instances: 2,
    exec_mode: 'cluster',
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 3002,
      WS_PORT: 3003,
      // All other env vars should be loaded from .env file
    },
    env_file: '.env',   // PM2 will automatically load .env
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    time: true
  }]
};
