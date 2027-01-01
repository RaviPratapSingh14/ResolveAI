package com.resolveai.conversation.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.resolveai.conversation.entity.Message;
import com.resolveai.conversation.entity.MessageType;
import com.resolveai.user.dto.UserDto;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MessageDto {
    private UUID id;
    private UUID ticketId;
    private UserDto sender;
    private MessageType messageType;
    private String body;
    @JsonProperty("isInternal")
    private boolean isInternal;
    private Instant createdAt;

    public static MessageDto from(Message message) {
        return MessageDto.builder()
                .id(message.getId())
                .ticketId(message.getTicketId())
                .sender(UserDto.from(message.getSender()))
                .messageType(message.getMessageType())
                .body(message.getBody())
                .isInternal(message.isInternal())
                .createdAt(message.getCreatedAt())
                .build();
    }
}
