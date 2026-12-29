package com.sita.enterprises.TractorNow.repository;

import com.sita.enterprises.TractorNow.dto.calling.UserSearchResponse;
import com.sita.enterprises.TractorNow.entity.User;
import com.sita.enterprises.TractorNow.enums.UserRole;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository
        extends JpaRepository<User, Long> {

    Optional<User> findByMobile(String mobile);

    Optional<User> findByEmail(String email);

    Optional<User> findByEmailOrMobile(String email, String mobile);

    Optional<User> findByGoogleSub(String googleSub);

    boolean existsByMobile(String mobile);

    boolean existsByEmail(String email);

    boolean existsByMobileAndIdNot(String mobile, Long id);
    boolean existsByEmailAndIdNot(String email, Long id);

    boolean existsByGoogleSub(String googleSub);

    @Query("""
    SELECT new com.sita.enterprises.TractorNow.dto.calling.UserSearchResponse(
        u.id,
        u.fullName,
        u.role,
        u.profileImage
    )
    FROM User u
    WHERE u.active = true
      AND u.id <> :currentUserId
      AND (
          LOWER(u.fullName) LIKE LOWER(CONCAT('%', :query, '%'))
          OR u.mobile LIKE CONCAT('%', :query, '%')
      )
      AND (:role IS NULL OR u.role = :role)
    ORDER BY u.fullName ASC
""")
    List<UserSearchResponse> searchUsers(
            @Param("query") String query,
            @Param("currentUserId") Long currentUserId,
            @Param("role") UserRole role,
            Pageable pageable
    );
}