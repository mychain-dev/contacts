// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// One wallet-selected directory. The host enforces access via contract grants.
// A parent is an organisational relationship, never an authorisation grant.
contract Network {
    struct Entity {
        uint32 id;
        string name;
        uint8 kind;
        uint32 parent;
        address profile;
    }
    uint32 private next;
    Entity[] private rows;
    mapping(uint32 => uint256) private position;

    function entities() external view returns (Entity[] memory) { return rows; }

    function validate(uint32 id, string calldata name, uint8 kind, uint32 parent) private view {
        require(bytes(name).length > 0 && bytes(name).length <= 96 && kind < 3, "invalid entity");
        while (parent != 0) {
            require(parent != id && position[parent] != 0, "invalid parent");
            parent = rows[position[parent]-1].parent;
        }
    }

    function create(string calldata name, uint8 kind, uint32 parent, address profile) external {
        require(rows.length < 128, "directory full");
        uint32 id = ++next;
        validate(id, name, kind, parent);
        rows.push(Entity(id, name, kind, parent, profile));
        position[id] = rows.length;
    }

    function update(uint32 id, string calldata name, uint8 kind, uint32 parent, address profile) external {
        require(position[id] != 0, "unknown entity");
        validate(id, name, kind, parent);
        rows[position[id]-1] = Entity(id, name, kind, parent, profile);
    }

    function remove(uint32 id) external {
        uint256 i = position[id];
        require(i != 0, "unknown entity");
        for (uint256 j; j < rows.length; ++j) require(rows[j].parent != id, "move children first");
        if (i != rows.length) {
            rows[i-1] = rows[rows.length-1];
            position[rows[i-1].id] = i;
        }
        rows.pop();
        delete position[id];
    }
}
