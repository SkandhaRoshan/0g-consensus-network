#!/bin/bash
cd "$(dirname "$0")/.."
source .env
cd contracts
forge script script/Deploy.s.sol --rpc-url $ZEROG_RPC_URL --private-key $PRIVATE_KEY --broadcast --legacy --gas-price 200gwei
