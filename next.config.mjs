import { networkInterfaces } from 'node:os';

// Phones use a LAN address rather than localhost. Permit the machine's assigned
// IPv4 hosts for dev resources without opening development access to all origins.
const localHosts = Object.values(networkInterfaces()).flatMap(addresses =>
  (addresses || []).filter(address => address.family === 'IPv4' && !address.internal)
    .map(address => address.address));

const nextConfig = {
  allowedDevOrigins: localHosts
};

export default nextConfig;
