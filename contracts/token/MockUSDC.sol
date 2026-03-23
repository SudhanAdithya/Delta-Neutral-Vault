// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockUSDC
 * @author Delta-Neutral Vault Project
 * @notice Mock USDC token for testing and local development.
 * @dev Uses 6 decimals to match real USDC behavior.
 *      Anyone can mint tokens to themselves for testing purposes.
 */
contract MockUSDC is ERC20 {
    uint8 private constant DECIMALS = 6;

    /**
     * @notice Deploys MockUSDC with the name "Mock USDC" and symbol "mUSDC".
     */
    constructor() ERC20("Mock USDC", "mUSDC") {}

    /**
     * @notice Returns the number of decimals (6, matching real USDC).
     */
    function decimals() public pure override returns (uint8) {
        return DECIMALS;
    }

    /**
     * @notice Mints mock USDC to the caller. Open for testing.
     * @param amount The amount to mint (in 6-decimal format).
     */
    function mint(uint256 amount) external {
        _mint(msg.sender, amount);
    }

    /**
     * @notice Mints mock USDC to a specified address. Open for testing.
     * @param to The recipient address.
     * @param amount The amount to mint (in 6-decimal format).
     */
    function mintTo(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
