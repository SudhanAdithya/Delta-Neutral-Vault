// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ProjectToken (DNV - Delta Neutral Vault Token)
 * @author Delta-Neutral Vault Project
 * @notice ERC20 governance and utility token for the Delta-Neutral Vault protocol.
 * @dev Used for:
 *      - Protocol governance voting
 *      - Fee discount eligibility (holders get reduced protocol fees)
 *      - Staking rewards distribution
 *      Only the owner (protocol deployer) can mint new tokens.
 *      Any holder can burn their own tokens.
 */
contract ProjectToken is ERC20, ERC20Burnable, Ownable {
    /// @notice Maximum supply cap: 100 million tokens.
    uint256 public constant MAX_SUPPLY = 100_000_000 * 1e18;

    /// @notice Emitted when tokens are minted.
    event TokensMinted(address indexed to, uint256 amount);

    /// @notice Error when minting would exceed max supply.
    error ExceedsMaxSupply(uint256 requested, uint256 available);
    /// @notice Error for zero-amount operations.
    error ZeroAmount();
    /// @notice Error for zero-address operations.
    error ZeroAddress();

    /**
     * @notice Deploys the ProjectToken with an initial supply minted to the deployer.
     * @param initialSupply The initial number of tokens to mint (in wei).
     */
    constructor(uint256 initialSupply) ERC20("DeltaNeutralVault", "DNV") Ownable(msg.sender) {
        if (initialSupply > MAX_SUPPLY) {
            revert ExceedsMaxSupply(initialSupply, MAX_SUPPLY);
        }
        if (initialSupply > 0) {
            _mint(msg.sender, initialSupply);
            emit TokensMinted(msg.sender, initialSupply);
        }
    }

    /**
     * @notice Mints new tokens to a specified address. Owner only.
     * @param to The recipient address.
     * @param amount The number of tokens to mint (in wei).
     */
    function mint(address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        if (totalSupply() + amount > MAX_SUPPLY) {
            revert ExceedsMaxSupply(amount, MAX_SUPPLY - totalSupply());
        }
        _mint(to, amount);
        emit TokensMinted(to, amount);
    }
}
