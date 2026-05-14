// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract AgentStaking is AccessControl, ReentrancyGuard {
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
    
    struct Stake {
        uint256 amount;
        uint256 lockedUntil;
        uint256 slashedAmount;
        uint256 rewardsEarned;
        uint256 lastRewardClaim;
        bool isLocked;
    }
    
    mapping(address => Stake) public stakes;
    mapping(address => uint256) public totalStaked;
    mapping(address => uint256[]) public stakeHistory;
    
    uint256 public minStake = 100 ether;
    uint256 public maxStake = 10000 ether;
    uint256 public lockPeriod = 30 days;
    uint256 public rewardRate = 10; // 10% APY
    uint256 public totalStakedAmount;
    uint256 public totalRewardsDistributed;
    
    event Staked(address indexed agent, uint256 amount, uint256 totalStake);
    event Unstaked(address indexed agent, uint256 amount);
    event Slashed(address indexed agent, uint256 amount, string reason);
    event RewardsClaimed(address indexed agent, uint256 amount);
    
    function stake() external payable nonReentrant {
        require(msg.value >= minStake, "Below minimum stake");
        require(msg.value <= maxStake, "Above maximum stake");
        
        Stake storage s = stakes[msg.sender];
        s.amount += msg.value;
        s.lockedUntil = block.timestamp + lockPeriod;
        s.isLocked = true;
        
        totalStakedAmount += msg.value;
        totalStaked[msg.sender] = s.amount;
        stakeHistory[msg.sender].push(msg.value);
        
        emit Staked(msg.sender, msg.value, s.amount);
    }
    
    function unstake(uint256 amount) external nonReentrant {
        Stake storage s = stakes[msg.sender];
        require(s.amount >= amount, "Insufficient stake");
        require(block.timestamp >= s.lockedUntil, "Still locked");
        
        s.amount -= amount;
        totalStakedAmount -= amount;
        totalStaked[msg.sender] = s.amount;
        
        payable(msg.sender).transfer(amount);
        emit Unstaked(msg.sender, amount);
    }
    
    function slash(address agent, uint256 amount, string calldata reason) 
        external onlyRole(ADMIN_ROLE) {
        Stake storage s = stakes[agent];
        require(s.amount >= amount, "Cannot slash more than staked");
        
        s.amount -= amount;
        s.slashedAmount += amount;
        totalStakedAmount -= amount;
        
        emit Slashed(agent, amount, reason);
    }
    
    function claimRewards() external nonReentrant {
        Stake storage s = stakes[msg.sender];
        uint256 timeElapsed = block.timestamp - s.lastRewardClaim;
        uint256 reward = (s.amount * rewardRate * timeElapsed) / (365 days * 100);
        
        s.rewardsEarned += reward;
        s.lastRewardClaim = block.timestamp;
        totalRewardsDistributed += reward;
        
        payable(msg.sender).transfer(reward);
        emit RewardsClaimed(msg.sender, reward);
    }
}
