// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

contract AgentStaking is AccessControl, ReentrancyGuard {
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
    bytes32 public constant SLASHER_ROLE = keccak256("SLASHER_ROLE");

    struct Stake {
        uint256 amount;
        uint256 lockedUntil;
        uint256 slashedAmount;
        uint256 rewardsEarned;
        uint256 lastRewardClaim;
        bool isLocked;
    }

    mapping(address => Stake) public stakes;
    uint256 public totalStaked;
    uint256 public rewardPool;          // funded by fees or admin

    uint256 public minStake = 100 ether;
    uint256 public maxStakeTotal = 10000 ether;   // total stake per agent, not per tx
    uint256 public lockPeriod = 30 days;
    uint256 public constant REWARD_RATE = 10;     // 10% APY (basis points)

    event Staked(address indexed agent, uint256 amount, uint256 totalStake);
    event Unstaked(address indexed agent, uint256 amount);
    event Slashed(address indexed agent, uint256 amount, string reason);
    event RewardsClaimed(address indexed agent, uint256 amount);
    event RewardPoolFunded(address indexed from, uint256 amount);

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ADMIN_ROLE, msg.sender);
        _grantRole(SLASHER_ROLE, msg.sender);
    }

    // Anyone can fund the reward pool (e.g., from protocol fees)
    receive() external payable {
        rewardPool += msg.value;
        emit RewardPoolFunded(msg.sender, msg.value);
    }

    function stake() external payable nonReentrant {
        require(msg.value >= minStake, "Below minimum stake");
        require(stakes[msg.sender].amount + msg.value <= maxStakeTotal, "Exceeds max total stake");

        Stake storage s = stakes[msg.sender];
        if (s.lastRewardClaim == 0) {
            s.lastRewardClaim = block.timestamp;
        }
        s.amount += msg.value;
        s.lockedUntil = block.timestamp + lockPeriod;
        s.isLocked = true;

        totalStaked += msg.value;
        emit Staked(msg.sender, msg.value, s.amount);
    }

    function unstake(uint256 amount) external nonReentrant {
        Stake storage s = stakes[msg.sender];
        require(s.amount >= amount, "Insufficient stake");
        require(block.timestamp >= s.lockedUntil, "Still locked");

        s.amount -= amount;
        totalStaked -= amount;

        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "Transfer failed");
        emit Unstaked(msg.sender, amount);
    }

    function slash(address agent, uint256 amount, string calldata reason) external onlyRole(SLASHER_ROLE) {
        Stake storage s = stakes[agent];
        require(s.amount >= amount, "Cannot slash more than staked");
        s.amount -= amount;
        s.slashedAmount += amount;
        totalStaked -= amount;
        // slashed tokens are burned (or could be sent to treasury)
        emit Slashed(agent, amount, reason);
    }

    function claimRewards() external nonReentrant {
        Stake storage s = stakes[msg.sender];
        require(s.amount > 0, "No stake");

        uint256 timeElapsed = block.timestamp - s.lastRewardClaim;
        uint256 reward = (s.amount * REWARD_RATE * timeElapsed) / (365 days * 100);
        require(rewardPool >= reward, "Insufficient reward pool");

        rewardPool -= reward;
        s.rewardsEarned += reward;
        s.lastRewardClaim = block.timestamp;

        (bool success, ) = payable(msg.sender).call{value: reward}("");
        require(success, "Reward transfer failed");
        emit RewardsClaimed(msg.sender, reward);
    }

    // Admin functions
    function setMinStake(uint256 newMin) external onlyRole(ADMIN_ROLE) {
        minStake = newMin;
    }

    function setMaxStakeTotal(uint256 newMax) external onlyRole(ADMIN_ROLE) {
        maxStakeTotal = newMax;
    }

    function getStakeInfo(address agent) external view returns (Stake memory) {
        return stakes[agent];
    }
}